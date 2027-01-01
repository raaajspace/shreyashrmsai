import {createEngagementStore,ENGAGEMENT_TABLES} from './server/engagementStore.ts';
import {installPublicJobs,installAdminEngagement,startEngagementWorker} from './server/engagement.ts';
import {createSquadMedia,MEDIA_TABLE} from './server/squadMedia.ts';
import {installSquadAdmin,startSquadPushWorker} from './server/squadApp.ts';
import { createEmployeeAccounts, EMPLOYEE_TABLE } from './server/employeeAccounts.ts';
import { installEmployeePortal, installEmployeeProvisioning } from './server/employeePortal.ts';
import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mammoth from 'mammoth';
import { GoogleGenAI } from '@google/genai';
import { randomBytes } from 'node:crypto';
import { installAdminAuth } from './server/auth.ts';
import { createMysqlStore } from './server/mysqlStore.ts';
import { installScopedWorkspace } from './server/scopedWorkspace.ts';
import { installPublicHola,installAdminHola } from './server/hola.ts';
import { ADMIN_TABLE, createMysqlAdminStore } from './server/adminStore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

let ai: GoogleGenAI | undefined;
function getAi(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured.');
  return ai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions:{timeout:17000,retryOptions:{attempts:1}} });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_AI_MODELS = new Set([
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
]);

const DEFAULT_FALLBACK_CHAIN = ['gemini-3.5-flash-lite','gemini-3.8-flash'];

function sanitizeModelChain(rawChain: unknown, defaultFirst?: string): string[] {
  const input = Array.isArray(rawChain) ? rawChain : [];
  const alias=(m:string)=>m==='gemini-helium'?'gemini-3.5-flash-lite':m==='gemini-4-hydrogen'?'gemini-3.8-flash':m;
  if(defaultFirst)defaultFirst=alias(defaultFirst);
  const valid = input
    .map((m) => alias(String(m || '').trim()))
    .filter((m) => ALLOWED_AI_MODELS.has(m));
  const merged = [...new Set(valid)];
  if (defaultFirst && ALLOWED_AI_MODELS.has(defaultFirst) && !merged.includes(defaultFirst)) {
    merged.unshift(defaultFirst);
  }
  for (const fallback of DEFAULT_FALLBACK_CHAIN) {
    if (!merged.includes(fallback)) merged.push(fallback);
  }
  return merged;
}

function isQuotaOrRetryableError(err: unknown): { quota: boolean; retryable: boolean; msg: string } {
  const msg = err instanceof Error ? err.message : String(err || 'Unknown AI error');
  const lower = msg.toLowerCase();
  const status = (err as { status?: number; code?: number })?.status ||
    (err as { status?: number; code?: number })?.code;
  const quota =
    status === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit');
  const retryable =
    quota ||
    status === 404 || status === 408 || status === 502 ||
    status === 500 ||
    status === 503 ||
    status === 504 ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('timeout') ||
    lower.includes('not_found') || lower.includes('not found') || lower.includes('404') || lower.includes('abort') || lower.includes('empty output') || lower.includes('fetch failed');
  return { quota, retryable, msg:quota?'Gemini quota or rate limit reached.':status===401||status===403||lower.includes('api key')||lower.includes('permission')?'Gemini credentials or model access rejected. Check GEMINI_API_KEY in Hostinger.':retryable?'AI model unavailable, timed out, or returned no output.':'AI request failed. Verify the model and API key in Hostinger.' };
}

async function runWithAiFallback(
  modelChain: string[],
  buildParams: (model: string) => Record<string, unknown>
) {
  const fallbackTrail: Array<{ model: string; status: string; error?: string }> = [];
  let lastError: Error | null = null;

  for (const model of modelChain) {
    try {
      const interaction = await getAi().interactions.create(buildParams(model) as never);
      if(!interaction.output_text?.trim())throw Error('Empty output');
      fallbackTrail.push({ model, status: 'ok' });
      return { interaction, modelUsed: model, fallbackTrail };
    } catch (err) {
      const check = isQuotaOrRetryableError(err);
      fallbackTrail.push({
        model,
        status: check.quota ? 'quota_limited' : 'error',
        error: check.msg,
      });
      lastError = new Error(check.msg);
      if (!check.retryable) {
        break;
      }
    }
  }

  throw Object.assign(lastError || new Error('All configured AI models failed.'), {
    fallbackTrail,
  });
}

const RESUME_EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    firstName: { type: 'string', description: 'First name of the candidate' },
    lastName: { type: 'string', description: 'Last name of the candidate' },
    nickname: { type: 'string', description: 'Preferred name or nickname if mentioned' },
    fatherName: { type: 'string' },
    motherName: { type: 'string' },
    dob: { type: 'string', description: 'Date of birth in YYYY-MM-DD format if available' },
    gender: { type: 'string', description: 'Male, Female, or Other if clearly stated' },
    maritalStatus: { type: 'string', description: 'Single, Married, or Others if stated' },
    bloodGroup: { type: 'string' },
    email: { type: 'string' },
    phone: { type: 'string' },
    altPhone: { type: 'string' },
    whatsapp: { type: 'string' },
    currentAddress: { type: 'string' },
    permanentAddress: { type: 'string' },
    qualification: { type: 'string' },
    previousCompany: { type: 'string' },
    previousCtc: { type: 'string' },
    designation: { type: 'string', description: 'Most recent or target job title' },
    department: {
      type: 'string',
      description:
        'Best matching department from: Events & Execution, Digital & Social, Creative & Production, PR & Promotions, Sales & BD, Finance & Accounts, HR & Operations',
    },
    linkedin: { type: 'string' },
    instagram: { type: 'string' },
    facebook: { type: 'string' },
    twitter: { type: 'string' },
    hobbies: { type: 'string' },
    languagesKnown: { type: 'string' },
    careerGoal: { type: 'string' },
    aadharNumber: { type: 'string' },
    panNumber: { type: 'string' },
    accountNumber: { type: 'string' },
    ifscCode: { type: 'string' },
    bankBranch: { type: 'string' },
  },
};

const INSURANCE_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

const INSURANCE_EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    provider: {
      type: 'string',
      description: 'Insurance company name, e.g., IndusInd General Insurance, Star Health, HDFC Ergo',
    },
    policyNumber: {
      type: 'string',
      description: 'Policy number printed on the card',
    },
    memberId: {
      type: 'string',
      description: 'UHID No., Member ID, Card ID, or Certificate No.',
    },
    insuredName: {
      type: 'string',
      description: 'Insured employee or member full name as printed on the card',
    },
    age: {
      type: 'number',
      description: 'Age as a number if printed on the card, otherwise 0',
    },
    gender: {
      type: 'string',
      description: 'Male, Female, or Other if printed (normalize M->Male, F->Female)',
    },
    planType: {
      type: 'string',
      description: 'Plan or card type such as HealthCare GMC, Group Mediclaim, Family Floater, Individual',
    },
    sumInsured: {
      type: 'number',
      description: 'Sum insured / coverage amount in INR as a number, or 0 if not shown',
    },
    validFrom: {
      type: 'string',
      description: 'Policy start date in YYYY-MM-DD format if shown, otherwise empty string',
    },
    validTill: {
      type: 'string',
      description: 'Valid Up To / expiry date converted to YYYY-MM-DD format (e.g. 02-04-2027 -> 2027-04-02)',
    },
    tpaContact: {
      type: 'string',
      description: 'TPA helpline phone number, toll-free number, or customer care email printed on the card',
    },
    supportEmail: {
      type: 'string',
      description: 'Support or feedback email address printed on the card if present',
    },
  },
};

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
    if (isProduction) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  app.use('/api/auth/login', express.json({ limit: '8kb' }));
  const DATA_DIR = process.env.HRMS_DATA_DIR ? path.resolve(process.env.HRMS_DATA_DIR) : path.resolve(__dirname, '.data');
  const workspaceRaw = (process.env.DB_WORKSPACE_KEY || process.env.HRMS_WORKSPACE_KEY || '').trim() || 'shreyas-main';
  const configuredProviderRaw = (process.env.DB_PROVIDER || '').trim().toLowerCase() || (process.env.DATABASE_URL ? 'mysql' : 'browser-only');
  const tableRaw = ((['mysql', 'hostinger-mysql'].includes(configuredProviderRaw) ? process.env.MYSQL_TABLE : process.env.SUPABASE_TABLE) || '').trim() || 'hrms_workspace_state';
  const validWorkspace = /^[a-zA-Z0-9_-]{1,64}$/.test(workspaceRaw);
  const validTable = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(tableRaw);
  const knownProvider = ['mysql', 'hostinger-mysql', 'supabase', 'custom_rest', 'custom-rest', 'local', 'local-server', 'browser-only', 'none'].includes(configuredProviderRaw);
  const scopeError = !validWorkspace || !validTable || !knownProvider ||
    (['mysql', 'hostinger-mysql'].includes(configuredProviderRaw) && [ADMIN_TABLE, EMPLOYEE_TABLE, 'hrms_squad_app_state_v2', MEDIA_TABLE,...ENGAGEMENT_TABLES].includes(tableRaw.toLowerCase()));
  // Invalid deployment settings disable all server-side storage operations,
  // rather than crashing the app or silently writing into a fallback database.
  const configuredWorkspace = validWorkspace ? workspaceRaw : 'shreyas-main';
  const configuredTable = validTable ? tableRaw : 'hrms_workspace_state';
  const configuredProvider = scopeError ? 'browser-only' : ['mysql', 'hostinger-mysql'].includes(configuredProviderRaw) ? 'mysql' :
    configuredProviderRaw === 'supabase' ? 'supabase' :
    ['custom_rest', 'custom-rest'].includes(configuredProviderRaw) ? 'custom-rest' :
    ['local', 'local-server'].includes(configuredProviderRaw) ? 'local-server' : 'browser-only';
  if (scopeError) console.warn('HRMS database disabled: check DB_PROVIDER, DB_WORKSPACE_KEY and the provider table name.');
  const mysqlStore = configuredProvider === 'mysql'
    ? createMysqlStore(process.env.DATABASE_URL, configuredTable, configuredWorkspace) : null;
  const adminStore = configuredProvider === 'mysql' ? createMysqlAdminStore(process.env.DATABASE_URL, configuredWorkspace) : null;
  const employeeAccounts = mysqlStore ? createEmployeeAccounts(process.env.DATABASE_URL, configuredWorkspace) : null;
  const squadStore = mysqlStore ? createMysqlStore(process.env.DATABASE_URL, "hrms_squad_app_state_v2", configuredWorkspace) : null;
  const engagementStore=mysqlStore?createEngagementStore(process.env.DATABASE_URL,configuredWorkspace):null;
  const squadMedia=mysqlStore?createSquadMedia(process.env.DATABASE_URL,configuredWorkspace):null;
  const auth = installAdminAuth(app, isProduction, adminStore, Boolean(employeeAccounts));
  installEmployeePortal(app,isProduction,mysqlStore,employeeAccounts,squadStore,configuredWorkspace,squadMedia,engagementStore);
  installPublicHola(app,mysqlStore);
  installPublicJobs(app,engagementStore,mysqlStore);
  app.use('/api', auth.requireAdmin, auth.checkMutation, express.json({ limit: '15mb' }));
  installScopedWorkspace(app, mysqlStore, configuredWorkspace, employeeAccounts);
  installEmployeeProvisioning(app,mysqlStore,employeeAccounts);
  installSquadAdmin(app,squadStore,configuredWorkspace,mysqlStore);
  installAdminEngagement(app,engagementStore,mysqlStore);
  startEngagementWorker(engagementStore,mysqlStore,squadStore);
  startSquadPushWorker(squadStore,configuredWorkspace,mysqlStore,employeeAccounts);
  installAdminHola(app,mysqlStore);

  app.post('/api/scan-resume', async (req, res) => {
    try {
      const { fileName, mimeType, base64Data } = req.body ?? {};

      if (!base64Data || typeof base64Data !== 'string') {
        res.status(400).json({ error: 'Missing uploaded file content.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'AI scanning is unavailable because GEMINI_API_KEY is not configured in Hostinger > Environment variables.',
        });
        return;
      }

      const normalizedMime = String(mimeType || '').toLowerCase().trim();
      const lowerName = String(fileName || '').toLowerCase();
      const isDocx =
        normalizedMime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lowerName.endsWith('.docx');

      if (!isDocx && !ALLOWED_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({
          error: 'Supported formats are JPEG, JPG, PNG, PDF, and DOCX.',
        });
        return;
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'File must be 8 MB or smaller.' });
        return;
      }

      const systemInstruction =
        'You are an HR resume and onboarding document parser for Shreyas Media. Extract every clearly visible candidate detail into the requested JSON schema. Return empty strings for missing fields. Do not fabricate or guess sensitive IDs, phone numbers, or bank details.';

      let inputBlocks: Array<Record<string, unknown>>;

      if (isDocx) {
        const extracted = await mammoth.extractRawText({ buffer });
        const textContent = (extracted.value || '').trim();
        if (!textContent) {
          res.status(400).json({ error: 'No readable text could be extracted from the DOCX file.' });
          return;
        }
        inputBlocks = [
          {
            type: 'text',
            text: `Extract candidate profile details from this resume/document (${String(fileName || 'document.docx')}):\n\n${textContent.slice(0, 25000)}`,
          },
        ];
      } else if (normalizedMime === 'application/pdf') {
        inputBlocks = [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: base64Data,
          },
          {
            type: 'text',
            text: 'Extract all visible candidate/employee details from this PDF document into JSON.',
          },
        ];
      } else {
        const imgMime = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;
        inputBlocks = [
          {
            type: 'image',
            mime_type: imgMime,
            data: base64Data,
          },
          {
            type: 'text',
            text: 'Extract all visible candidate/employee details from this resume or ID document image into JSON.',
          },
        ];
      }

      const modelChain = sanitizeModelChain(req.body?.modelChain, 'gemini-4-hydrogen');
      const { interaction, modelUsed, fallbackTrail } = await runWithAiFallback(
        modelChain,
        (model) => ({
          model,
          system_instruction: systemInstruction,
          input: inputBlocks,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: RESUME_EXTRACT_SCHEMA,
          },
        })
      );

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawJson);

      res.json({ extracted: parsed, modelUsed, fallbackTrail });
    } catch (err) {
      const message = isQuotaOrRetryableError(err).msg;
      const fallbackTrail = (err as { fallbackTrail?: unknown })?.fallbackTrail;
      res.status(500).json({ error: message, fallbackTrail });
    }
  });

  app.post('/api/scan-insurance', async (req, res) => {
    try {
      const { fileName, mimeType, base64Data } = req.body ?? {};

      if (!base64Data || typeof base64Data !== 'string') {
        res.status(400).json({ error: 'Missing uploaded insurance card content.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'AI card scanning is unavailable because GEMINI_API_KEY is not configured in Hostinger > Environment variables.',
        });
        return;
      }

      const lowerName = String(fileName || '').toLowerCase();
      let normalizedMime = String(mimeType || '').toLowerCase().trim();
      if (!normalizedMime && lowerName.endsWith('.pdf')) normalizedMime = 'application/pdf';
      if (!normalizedMime && lowerName.endsWith('.png')) normalizedMime = 'image/png';
      if (!normalizedMime && (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg'))) {
        normalizedMime = 'image/jpeg';
      }

      if (!INSURANCE_ALLOWED_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({
          error: 'Supported insurance card formats are PDF, JPG, JPEG, and PNG.',
        });
        return;
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'Insurance card file must be 8 MB or smaller.' });
        return;
      }

      const systemInstruction =
        'You are an HR group health insurance card parser for Shreyas Media. Extract every clearly visible policy and member detail from the uploaded insurance e-card (such as IndusInd, Reliance, Star Health, HDFC Ergo, ICICI Lombard, New India, MediAssist, etc.) into the JSON schema. Convert dates from DD-MM-YYYY or DD/MM/YYYY to YYYY-MM-DD. Normalize gender F->Female and M->Male. For UHID No. / Card ID / Certificate No., place it in memberId. Return empty strings (or 0 for numbers) for missing fields. Do not fabricate or guess values.';

      const inputBlocks: Array<Record<string, unknown>> =
        normalizedMime === 'application/pdf'
          ? [
              {
                type: 'document',
                mime_type: 'application/pdf',
                data: base64Data,
              },
              {
                type: 'text',
                text: `Extract all visible insurance card details from this PDF (${String(fileName || 'insurance.pdf')}) into JSON.`,
              },
            ]
          : [
              {
                type: 'image',
                mime_type: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
                data: base64Data,
              },
              {
                type: 'text',
                text: `Extract all visible insurance card details from this image (${String(fileName || 'insurance.png')}) into JSON.`,
              },
            ];

      const modelChain = sanitizeModelChain(req.body?.modelChain, 'gemini-4-hydrogen');
      const { interaction, modelUsed, fallbackTrail } = await runWithAiFallback(
        modelChain,
        (model) => ({
          model,
          system_instruction: systemInstruction,
          input: inputBlocks,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: INSURANCE_EXTRACT_SCHEMA,
          },
        })
      );

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawJson);

      res.json({ extracted: parsed, modelUsed, fallbackTrail });
    } catch (err) {
      const message = isQuotaOrRetryableError(err).msg;
      const fallbackTrail = (err as { fallbackTrail?: unknown })?.fallbackTrail;
      res.status(500).json({ error: message, fallbackTrail });
    }
  });

  app.post('/api/ai-generate', async (req, res) => {
    try {
      const { prompt, systemInstruction, modelChain: rawChain } = req.body ?? {};
      const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';

      if (!cleanPrompt) {
        res.status(400).json({ error: 'Prompt text is required.' });
        return;
      }

      if (cleanPrompt.length > 25000) {
        res.status(400).json({ error: 'Prompt is too long (max 25,000 characters).' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'AI generation is unavailable because GEMINI_API_KEY is not configured in Hostinger > Environment variables.',
        });
        return;
      }

      const modelChain = sanitizeModelChain(rawChain);
      const fallbackTrail:Array<{model:string;status:string;error?:string}>=[];
      let lastError='No AI model returned content.';
      for(const model of modelChain){
        try{
          const result=await getAi().models.generateContent({model,contents:cleanPrompt,config:{
            systemInstruction:typeof systemInstruction==='string'&&systemInstruction.trim()?systemInstruction.trim().slice(0,4000):'Write concise, professional HR communications for Shreyas Media.',
            maxOutputTokens:4096,abortSignal:AbortSignal.timeout(17000),httpOptions:{timeout:17000,retryOptions:{attempts:1}}
          }});
          const text=result.text?.trim();if(!text)throw Error('Empty output');
          fallbackTrail.push({model,status:'ok'});res.json({text,modelUsed:model,fallbackTrail});return;
        }catch(err){const check=isQuotaOrRetryableError(err);lastError=check.msg;fallbackTrail.push({model,status:check.quota?'quota_limited':'error',error:check.msg});if(!check.retryable)break;}
      }
      res.status(502).json({error:lastError,fallbackTrail});
    } catch (err) {
      const message = isQuotaOrRetryableError(err).msg;
      const fallbackTrail = (err as { fallbackTrail?: unknown })?.fallbackTrail;
      res.status(500).json({ error: message, fallbackTrail });
    }
  });

  const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '4:5', '3:4', '9:16', '16:9', '4:3', '3:2']);

  function parseSafeImageDataUrl(raw: unknown): { mime_type: string; data: string } | null {
    if (typeof raw !== 'string' || !raw.startsWith('data:image/')) return null;
    const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) return null;
    const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const data = match[2].replace(/\s+/g, '');
    if (data.length > 8 * 1024 * 1024 * 1.4) return null;
    return { mime_type: mime, data };
  }

  app.post('/api/ai-generate-image', async (req, res) => {
    try {
      const { prompt, aspectRatio, referenceImageDataUrl, employeePhotoDataUrl } = req.body ?? {};
      const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';

      if (!cleanPrompt) {
        res.status(400).json({ error: 'Poster prompt is required.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'AI image generation is unavailable because GEMINI_API_KEY is not configured in Hostinger > Environment variables.',
        });
        return;
      }

      const safeAspect = ALLOWED_ASPECT_RATIOS.has(String(aspectRatio))
        ? String(aspectRatio)
        : '1:1';

      const refImg = parseSafeImageDataUrl(referenceImageDataUrl);
      const empImg = parseSafeImageDataUrl(employeePhotoDataUrl);

      const inputBlocks: Array<Record<string, unknown>> = [];
      if (refImg) {
        inputBlocks.push({
          type: 'image',
          mime_type: refImg.mime_type,
          data: refImg.data,
        });
      }
      if (empImg) {
        inputBlocks.push({
          type: 'image',
          mime_type: empImg.mime_type,
          data: empImg.data,
        });
      }
      inputBlocks.push({
        type: 'text',
        text: cleanPrompt.slice(0, 6000),
      });

      const imageAi=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY,httpOptions:{timeout:80000,retryOptions:{attempts:1}}});
      const interaction = await imageAi.interactions.create({
        model: 'gemini-3.1-flash-image',
        input: inputBlocks.length === 1 ? cleanPrompt.slice(0, 6000) : (inputBlocks as never),
        response_format: {
          type: 'image',
          aspect_ratio: safeAspect,
        } as never,
        store: false,
      });

      let outputImg = interaction.output_image;
      if (!outputImg?.data) {
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'image' && block.data) {
                outputImg = { type: 'image', data: block.data, mime_type: block.mime_type };
                break;
              }
            }
          }
          if (outputImg?.data) break;
        }
      }

      if (!outputImg?.data) {
        res.status(502).json({
          error: 'The AI model did not return an image. Please try adjusting your prompt.',
        });
        return;
      }

      const mimeType = outputImg.mime_type || 'image/png';
      res.json({
        imageUrl: `data:${mimeType};base64,${outputImg.data}`,
        mimeType,
        modelUsed: 'gemini-3.1-flash-image',
      });
    } catch (err) {
      const message = isQuotaOrRetryableError(err).msg;
      res.status(500).json({ error: message });
    }
  });

  // ---------------------------------------------------------------------------
  // Database Connection & Sync API (/api/db/*)
  // Supports: Supabase (via server env), Custom REST (via server env),
  // and built-in confined Server File Store (.data/) for Hostinger/Node hosting.
  // Secrets stay strictly in server process.env; never accepted from browser UI.
  // ---------------------------------------------------------------------------
  const mysqlConfigMessage = 'Hostinger MySQL is not configured. Create or assign a database in Hostinger, verify DATABASE_URL (mysql://, local server), and redeploy.';
  const supabaseKey = () => String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const supabaseHeaders = (key: string): Record<string, string> => ({
    apikey: key,
    ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }),
  });
  // Full-workspace snapshots require a verified full-access administrator. A client cannot select
  // another workspace, provider or table even when using a valid session.
  app.use('/api/db', (req, res, next) => {
    if (req.method === 'GET' && req.path === '/status') return next();
    if (configuredProvider === 'browser-only') {
      res.status(503).json({ error: scopeError
        ? 'Database disabled: correct DB_PROVIDER, DB_WORKSPACE_KEY and the provider table name in server environment variables.'
        : 'No server database configured. Connect a database in Hostinger and set DB_PROVIDER before synchronizing.' });
      return;
    }
    const body = req.body || {};
    const query = req.query;
    const match = (value: unknown, expected: string) => value === undefined || value === expected;
    if (!match(body.workspaceKey, configuredWorkspace) || !match(query.workspaceKey, configuredWorkspace) ||
        !match(body.tableName, configuredTable) || !match(query.tableName, configuredTable) ||
        !match(body.provider, configuredProvider) || !match(query.provider, configuredProvider)) {
      res.status(403).json({ error: 'Database provider, workspace and table must match the server configuration.' });
      return;
    }
    next();
  });

  const isPrivateOrUnsafeHost = (hostname: string): boolean => {
    const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !h ||
      h === 'localhost' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      h.endsWith('.local') ||
      h.endsWith('.localhost') ||
      h.endsWith('.internal')
    ) {
      return true;
    }
    if (h.includes(':')) return true; // Block raw IPv6 literals
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return true;
      }
    }
    return false;
  };

  const parseSafeHttpsUrl = (raw?: string): URL | null => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return null;
      if (parsed.username || parsed.password) return null;
      if (isPrivateOrUnsafeHost(parsed.hostname)) return null;
      return parsed;
    } catch {
      return null;
    }
  };

  const parseWorkspaceKey = (raw: unknown): string | null => {
    const val = String(raw || configuredWorkspace).trim();
    return /^[a-zA-Z0-9_-]{1,64}$/.test(val) ? val : null;
  };

  const parseTableName = (raw: unknown): string | null => {
    const fallback = configuredTable;
    const val = String(raw || fallback).trim();
    return /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(val) ? val : null;
  };

  const resolveConfinedSnapshotFile = (workspaceKey: string): string => {
    const resolved = path.resolve(DATA_DIR, `${workspaceKey}.json`);
    if (!resolved.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid workspace storage path.');
    }
    return resolved;
  };

  const resolveActiveProvider = (
    requested?: unknown
  ): 'mysql' | 'supabase' | 'local-server' | 'custom-rest' | 'browser-only' => {
    return configuredProvider;
  };

  const checkDbCsrfHeader = (req: express.Request, res: express.Response): boolean => {
    if (req.headers['x-requested-with'] !== 'ShreyasHRMS') {
      res.status(403).json({ error: 'Missing required workspace request header.' });
      return false;
    }
    return true;
  };

  // The disabled legacy employee portal used plaintext passwords. Never store
  // or return those credentials in shared workspace snapshots.
  const withoutLegacyPortalPasswords = (snapshot: any) => {
    if (!snapshot || typeof snapshot !== 'object' || !snapshot.data ||
        !Array.isArray(snapshot.data.employees)) return snapshot;
    return {
      ...snapshot, data: {
        ...snapshot.data,
        employees: snapshot.data.employees.map((employee: unknown) => {
          if (!employee || typeof employee !== 'object' || Array.isArray(employee)) return employee;
          const { portalPassword: _password, ...record } = employee as Record<string, unknown>;
          return record;
        }),
      },
    };
  };

  app.get('/api/db/status', async (req, res) => {
    try {
      const workspaceKey = configuredWorkspace;
      const supaUrl = parseSafeHttpsUrl(process.env.SUPABASE_URL);
      const supaKey = supabaseKey();
      const customUrl = parseSafeHttpsUrl(process.env.DB_CUSTOM_REST_URL);
      const envProvider = knownProvider ? configuredProviderRaw : 'invalid';

      let localSnapshotExists = false;
      let localUpdatedAt: string | null = null;
      try {
        if (configuredProvider !== 'local-server') throw new Error('Not using server storage');
        const filePath = resolveConfinedSnapshotFile(workspaceKey);
        const stat = await fs.stat(filePath);
        localSnapshotExists = true;
        localUpdatedAt = stat.mtime.toISOString();
      } catch {
        localSnapshotExists = false;
      }

      res.json({
        activeProvider: resolveActiveProvider(),
        configuredEnvProvider: envProvider,
        supabaseConfigured: configuredProvider === 'supabase' && Boolean(supaUrl && supaKey),
        supabaseHost: supaUrl ? supaUrl.hostname : null,
        supabaseTable: configuredTable, // legacy UI compatibility
        tableName: configuredTable,
        mysqlConfigured: Boolean(mysqlStore),
        workspaceKey: configuredWorkspace,
        customRestConfigured: configuredProvider === 'custom-rest' && Boolean(customUrl),
        customRestHost: customUrl ? customUrl.hostname : null,
        localServerReady: configuredProvider === 'local-server',
        scopeError,
        localSnapshotExists,
        localUpdatedAt,
      });
    } catch {
      res.status(500).json({ error: 'Unable to read database status.' });
    }
  });

  app.post('/api/db/test', async (req, res) => {
    if (!checkDbCsrfHeader(req, res)) return;
    const started = Date.now();
    try {
      const provider = resolveActiveProvider(req.body?.provider);
      const workspaceKey = parseWorkspaceKey(req.body?.workspaceKey);
      const tableName = parseTableName(req.body?.tableName);
      if (!workspaceKey || !tableName) {
        res.status(400).json({ ok: false, provider, latencyMs: 0, message: 'Invalid workspace key or table name.' });
        return;
      }

      if (provider === 'mysql') {
        if (!mysqlStore) {
          res.status(503).json({ ok: false, provider, latencyMs: Date.now() - started, tableReady: false, message: mysqlConfigMessage });
          return;
        }
        try {
          const existingRecordAt = await mysqlStore.test();
          res.json({ ok: true, provider, latencyMs: Date.now() - started, tableReady: true, existingRecordAt,
            message: existingRecordAt ? 'Hostinger MySQL is connected. Existing workspace snapshot found.' :
              'Hostinger MySQL is connected and the workspace table is ready for your first Push.' });
        } catch {
          res.status(502).json({ ok: false, provider, latencyMs: Date.now() - started, tableReady: false,
            message: 'Could not connect to Hostinger MySQL or initialize its workspace table. Verify the assigned database and permissions.' });
        }
        return;
      }

      if (provider === 'supabase') {
        const supaUrl = parseSafeHttpsUrl(process.env.SUPABASE_URL);
        const supaKey = supabaseKey();
        if (!supaUrl || !supaKey) {
          res.json({
            ok: false,
            provider,
            latencyMs: Date.now() - started,
            tableReady: false,
            message:
              'SUPABASE_URL and a server-only SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY are not set in your server environment variables yet. Add them in Hostinger Environment Variables (or .env) and restart the server.',
          });
          return;
        }

        const endpoint = new URL(
          `/rest/v1/${tableName}?select=workspace_key,updated_at&workspace_key=eq.${encodeURIComponent(
            workspaceKey
          )}&limit=1`,
          supaUrl
        );
        const upstream = await fetch(endpoint.toString(), {
          method: 'GET',
          headers: {
            ...supabaseHeaders(supaKey),
            Accept: 'application/json',
          },
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });

        const latencyMs = Date.now() - started;
        if (!upstream.ok) {
          const text = await upstream.text().catch(() => '');
          const missingTable =
            upstream.status === 404 ||
            text.includes('42P01') ||
            text.includes('PGRST205') ||
            text.toLowerCase().includes('could not find the table');
          res.json({
            ok: false,
            provider,
            latencyMs,
            tableReady: !missingTable,
            message: missingTable
              ? `Connected to ${supaUrl.hostname}, but table "${tableName}" was not found. Copy and run the SQL script below in your Supabase SQL Editor.`
              : `Supabase returned HTTP ${upstream.status}. Verify your SUPABASE_SERVICE_ROLE_KEY and table permissions.`,
          });
          return;
        }

        const rows = (await upstream.json()) as Array<{
          workspace_key?: string;
          updated_at?: string;
        }>;
        if (!Array.isArray(rows)) throw new Error('Invalid Supabase response.');
        const existingRecordAt = rows[0]?.updated_at || null;
        res.json({
          ok: true,
          provider,
          latencyMs,
          tableReady: true,
          existingRecordAt,
          message: existingRecordAt
            ? `Connected to Supabase (${supaUrl.hostname}). Found saved workspace snapshot for "${workspaceKey}".`
            : `Connected to Supabase (${supaUrl.hostname}) and table "${tableName}" is ready for your first Push.`,
        });
        return;
      }

      if (provider === 'custom-rest') {
        const customUrl = parseSafeHttpsUrl(process.env.DB_CUSTOM_REST_URL);
        const token = String(process.env.DB_CUSTOM_REST_TOKEN || '').trim();
        if (!customUrl) {
          res.json({
            ok: false,
            provider,
            latencyMs: Date.now() - started,
            message:
              'DB_CUSTOM_REST_URL is not configured in server environment variables (must be a public HTTPS URL).',
          });
          return;
        }
        const testUrl = new URL(customUrl.toString());
        testUrl.searchParams.set('workspaceKey', workspaceKey);
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const upstream = await fetch(testUrl.toString(), {
          method: 'GET',
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        const latencyMs = Date.now() - started;
        if (!upstream.ok && upstream.status !== 404) {
          res.json({
            ok: false,
            provider,
            latencyMs,
            message: `Custom REST endpoint responded with HTTP ${upstream.status}.`,
          });
          return;
        }
        res.json({
          ok: true,
          provider,
          latencyMs,
          tableReady: true,
          message: `Connected to custom endpoint (${customUrl.hostname}).`,
        });
        return;
      }

      // Built-in local server storage test
      await fs.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
      const filePath = resolveConfinedSnapshotFile(workspaceKey);
      let existingRecordAt: string | null = null;
      try {
        const stat = await fs.stat(filePath);
        existingRecordAt = stat.mtime.toISOString();
      } catch {
        existingRecordAt = null;
      }
      res.json({
        ok: true,
        provider: 'local-server',
        latencyMs: Date.now() - started,
        tableReady: true,
        existingRecordAt,
        message: existingRecordAt
          ? `Server storage is writable and holds a snapshot for "${workspaceKey}".`
          : `Server storage (.data/) is ready and writable for "${workspaceKey}".`,
      });
    } catch {
      res.status(500).json({
        ok: false,
        provider: resolveActiveProvider(req.body?.provider),
        latencyMs: Date.now() - started,
        message: 'Could not reach the configured database endpoint.',
      });
    }
  });

  app.get('/api/db/state', async (req, res) => {
    try {
      const provider = resolveActiveProvider(req.query.provider);
      const workspaceKey = parseWorkspaceKey(req.query.workspaceKey);
      const tableName = parseTableName(req.query.tableName);
      if (!workspaceKey || !tableName) {
        res.status(400).json({ error: 'Invalid workspace key or table name.' });
        return;
      }

      if (provider === 'mysql') {
        if (!mysqlStore) { res.status(503).json({ error: mysqlConfigMessage }); return; }
        const record = await mysqlStore.read();
        res.json(record ? { found: true, updatedAt: record.updatedAt, snapshot: withoutLegacyPortalPasswords(record.snapshot) } : { found: false });
        return;
      }

      if (provider === 'supabase') {
        const supaUrl = parseSafeHttpsUrl(process.env.SUPABASE_URL);
        const supaKey = supabaseKey();
        if (!supaUrl || !supaKey) {
          res.status(400).json({
            error: 'SUPABASE_URL and a server-only SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY are not configured on the server.',
          });
          return;
        }

        const endpoint = new URL(
          `/rest/v1/${tableName}?select=workspace_key,payload,updated_at&workspace_key=eq.${encodeURIComponent(
            workspaceKey
          )}&limit=1`,
          supaUrl
        );
        const upstream = await fetch(endpoint.toString(), {
          method: 'GET',
          headers: {
            ...supabaseHeaders(supaKey),
            Accept: 'application/json',
          },
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        });
        if (!upstream.ok) {
          res.status(502).json({
            error: `Supabase returned HTTP ${upstream.status} while loading data. Check that table "${tableName}" exists.`,
          });
          return;
        }
        const rows = (await upstream.json()) as Array<{
          payload?: Record<string, unknown>;
          updated_at?: string;
        }>;
        if (!Array.isArray(rows) || rows.length === 0 || !rows[0]?.payload) {
          res.json({ found: false });
          return;
        }
        res.json({
          found: true,
          updatedAt: rows[0].updated_at,
          snapshot: withoutLegacyPortalPasswords(rows[0].payload),
        });
        return;
      }

      if (provider === 'custom-rest') {
        const customUrl = parseSafeHttpsUrl(process.env.DB_CUSTOM_REST_URL);
        const token = String(process.env.DB_CUSTOM_REST_TOKEN || '').trim();
        if (!customUrl) {
          res.status(400).json({ error: 'DB_CUSTOM_REST_URL is not configured on the server.' });
          return;
        }
        const fetchUrl = new URL(customUrl.toString());
        fetchUrl.searchParams.set('workspaceKey', workspaceKey);
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const upstream = await fetch(fetchUrl.toString(), {
          method: 'GET',
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        });
        if (upstream.status === 404) {
          res.json({ found: false });
          return;
        }
        if (!upstream.ok) {
          res.status(502).json({ error: `Custom endpoint returned HTTP ${upstream.status}.` });
          return;
        }
        const payload = (await upstream.json()) as {
          snapshot?: Record<string, unknown>;
          updatedAt?: string;
          data?: Record<string, unknown>;
        };
        const snapshot = payload.snapshot || (payload.data ? payload : null);
        if (!snapshot) {
          res.json({ found: false });
          return;
        }
        res.json({ found: true, updatedAt: payload.updatedAt, snapshot: withoutLegacyPortalPasswords(snapshot) });
        return;
      }

      // Local server JSON store
      const filePath = resolveConfinedSnapshotFile(workspaceKey);
      try {
        const raw = await fs.readFile(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as {
          updatedAt?: string;
          snapshot?: Record<string, unknown>;
        };
        if (!parsed.snapshot) {
          res.json({ found: false });
          return;
        }
        res.json({
          found: true,
          updatedAt: parsed.updatedAt,
          snapshot: withoutLegacyPortalPasswords(parsed.snapshot),
        });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') res.json({ found: false });
        else throw err;
      }
    } catch {
      res.status(500).json({ error: 'Unable to load workspace data from database.' });
    }
  });

  app.put('/api/db/state', async (req, res) => {
    if (!checkDbCsrfHeader(req, res)) return;
    try {
      const provider = resolveActiveProvider(req.body?.provider);
      const workspaceKey = parseWorkspaceKey(req.body?.workspaceKey);
      const tableName = parseTableName(req.body?.tableName);
      const snapshot = withoutLegacyPortalPasswords(req.body?.snapshot);

      if (!workspaceKey || !tableName) {
        res.status(400).json({ error: 'Invalid workspace key or table name.' });
        return;
      }
      if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) ||
          snapshot.schemaVersion !== 1 || snapshot.workspaceKey !== configuredWorkspace ||
          !snapshot.data || typeof snapshot.data !== 'object' || Array.isArray(snapshot.data)) {
        res.status(400).json({ error: 'Missing or invalid workspace snapshot payload.' });
        return;
      }

      const updatedAt = new Date().toISOString();
      const serialized = JSON.stringify(snapshot);
      const bytes = Buffer.byteLength(serialized, 'utf-8');

      if (provider === 'mysql') {
        if (!mysqlStore) { res.status(503).json({ error: mysqlConfigMessage }); return; }
        res.status(405).json({error:'Manual MySQL snapshot replacement is disabled. Reload the current HRMS to use automatic version-checked saves.'});
        return;
      }

      if (provider === 'supabase') {
        const supaUrl = parseSafeHttpsUrl(process.env.SUPABASE_URL);
        const supaKey = supabaseKey();
        if (!supaUrl || !supaKey) {
          res.status(400).json({
            error: 'SUPABASE_URL and a server-only SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY are not configured on the server.',
          });
          return;
        }

        const endpoint = new URL(
          `/rest/v1/${tableName}?on_conflict=workspace_key`,
          supaUrl
        );
        const upstream = await fetch(endpoint.toString(), {
          method: 'POST',
          headers: {
            ...supabaseHeaders(supaKey),
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify([
            {
              workspace_key: workspaceKey,
              payload: snapshot,
              updated_at: updatedAt,
            },
          ]),
          redirect: 'error',
          signal: AbortSignal.timeout(20000),
        });

        if (!upstream.ok) {
          res.status(502).json({
            error: `Supabase returned HTTP ${upstream.status} while saving data. Ensure table "${tableName}" exists with columns workspace_key, payload, updated_at.`,
          });
          return;
        }

        res.json({ ok: true, provider, updatedAt, bytes });
        return;
      }

      if (provider === 'custom-rest') {
        const customUrl = parseSafeHttpsUrl(process.env.DB_CUSTOM_REST_URL);
        const token = String(process.env.DB_CUSTOM_REST_TOKEN || '').trim();
        if (!customUrl) {
          res.status(400).json({ error: 'DB_CUSTOM_REST_URL is not configured on the server.' });
          return;
        }
        const putUrl = new URL(customUrl.toString());
        putUrl.searchParams.set('workspaceKey', workspaceKey);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const upstream = await fetch(putUrl.toString(), {
          method: 'PUT',
          headers,
          body: JSON.stringify({ workspaceKey, updatedAt, snapshot }),
          redirect: 'error',
          signal: AbortSignal.timeout(20000),
        });
        if (!upstream.ok) {
          res.status(502).json({ error: `Custom endpoint returned HTTP ${upstream.status}.` });
          return;
        }
        res.json({ ok: true, provider, updatedAt, bytes });
        return;
      }

      // Local server JSON store (atomic temp file write + rename)
      await fs.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
      const filePath = resolveConfinedSnapshotFile(workspaceKey);
      const tmpPath = resolveConfinedSnapshotFile(`${workspaceKey}.tmp-${randomBytes(12).toString('hex')}`);
      await fs.writeFile(
        tmpPath,
        JSON.stringify({ workspaceKey, updatedAt, snapshot }, null, 2),
        { encoding: 'utf-8', mode: 0o600, flag: 'wx' }
      );
      try { await fs.rename(tmpPath, filePath); } finally { await fs.unlink(tmpPath).catch(() => {}); }
      res.json({ ok: true, provider: 'local-server', updatedAt, bytes });
    } catch {
      res.status(500).json({ error: 'Unable to save workspace data to database.' });
    }
  });

  app.delete('/api/db/state', async (req, res) => {
    if (!checkDbCsrfHeader(req, res)) return;
    try {
      const provider = resolveActiveProvider(req.query.provider);
      const workspaceKey = parseWorkspaceKey(req.query.workspaceKey);
      const tableName = parseTableName(req.query.tableName);
      if (!workspaceKey || !tableName) {
        res.status(400).json({ error: 'Invalid workspace key or table name.' });
        return;
      }

      if (provider === 'mysql') {
        if (!mysqlStore) { res.status(503).json({ error: mysqlConfigMessage }); return; }
        res.status(405).json({error:'Bulk MySQL workspace deletion is disabled.'});
        return;
      }

      if (provider === 'supabase') {
        const supaUrl = parseSafeHttpsUrl(process.env.SUPABASE_URL);
        const supaKey = supabaseKey();
        if (!supaUrl || !supaKey) {
          res.status(400).json({ error: 'Supabase is not configured on the server.' });
          return;
        }
        const endpoint = new URL(
          `/rest/v1/${tableName}?workspace_key=eq.${encodeURIComponent(workspaceKey)}`,
          supaUrl
        );
        const upstream = await fetch(endpoint.toString(), {
          method: 'DELETE',
          headers: {
            ...supabaseHeaders(supaKey),
          },
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        });
        if (!upstream.ok) {
          res.status(502).json({ error: `Supabase returned HTTP ${upstream.status}.` });
          return;
        }
        res.json({ ok: true });
        return;
      }

      if (provider === 'custom-rest') {
        const customUrl = parseSafeHttpsUrl(process.env.DB_CUSTOM_REST_URL);
        const token = String(process.env.DB_CUSTOM_REST_TOKEN || '').trim();
        if (!customUrl) {
          res.status(400).json({ error: 'Custom REST endpoint is not configured.' });
          return;
        }
        const delUrl = new URL(customUrl.toString());
        delUrl.searchParams.set('workspaceKey', workspaceKey);
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const upstream = await fetch(delUrl.toString(), {
          method: 'DELETE',
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        });
        if (!upstream.ok && upstream.status !== 404) {
          res.status(502).json({ error: `Custom endpoint returned HTTP ${upstream.status}.` });
          return;
        }
        res.json({ ok: true });
        return;
      }

      const filePath = resolveConfinedSnapshotFile(workspaceKey);
      await fs.unlink(filePath).catch((err: NodeJS.ErrnoException) => { if (err.code !== 'ENOENT') throw err; });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Unable to delete remote workspace snapshot.' });
    }
  });

  // API routes must never return the SPA's HTML fallback.
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
  app.use('/api', (err: { type?: string; status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
    res.status(status).json({ error: status === 413 ? 'Request payload is too large.' : status === 400 ? 'Invalid JSON request.' : 'API request failed.' });
  });
  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    await fs.access(path.join(distPath, 'index.html'));
    app.use(express.static(distPath, { dotfiles: 'deny' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shreyas Media HRMS running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

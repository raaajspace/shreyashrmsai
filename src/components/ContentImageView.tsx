import {completedYearsAt,anniversaryHashtag} from '../utils/anniversary';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Employee,
  GeneratedPosterRecord,
  PosterAspectRatio,
  PosterOccasion,
  PosterTemplate,
} from '../types/employee';
import {
  buildWhatsAppHref,
  getFullName,
  readFileAsDataUrl,
} from '../utils/hrms';
import {
  POSTER_ASPECT_RATIOS,
  POSTER_OCCASIONS,
  interpolatePosterText,
  parsePosterCommand,
} from '../utils/posterDefaults';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';

interface ContentImageViewProps {
  employees: Employee[];
  templates: PosterTemplate[];
  gallery: GeneratedPosterRecord[];
  onAddTemplate: (tpl: Omit<PosterTemplate, 'id' | 'updatedAt'>) => void;
  onUpdateTemplate: (id: string, patch: Omit<PosterTemplate, 'id' | 'updatedAt'>) => void;
  onDeleteTemplate: (id: string) => void;
  onSavePoster: (poster: Omit<GeneratedPosterRecord, 'id' | 'createdAt'>) => void;
  onDeletePoster: (id: string) => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderBrandedPosterToPng(params: {
  template: PosterTemplate;
  employee: Employee | null;
  headline: string;
  subtext: string;
  aspectRatio: PosterAspectRatio;
}): Promise<string> {
  const ratioMeta =
    POSTER_ASPECT_RATIOS.find((r) => r.id === params.aspectRatio) || POSTER_ASPECT_RATIOS[0];
  const canvas = document.createElement('canvas');
  canvas.width = ratioMeta.w;
  canvas.height = ratioMeta.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const { w, h } = ratioMeta;
  const { template, employee } = params;
  if(isSafeImageOrDocUrl(template.referenceImageDataUrl)){
    const image=await loadHtmlImage(template.referenceImageDataUrl!);
    if(!image)return '';
    canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    ctx.drawImage(image,0,0);return canvas.toDataURL('image/png');
  }


  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, template.primaryColor || '#0b1933');
  grad.addColorStop(1, '#090f1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);


  // Border frame
  ctx.strokeStyle = template.accentColor || '#f4b400';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4;
  ctx.strokeRect(38, 38, w - 76, h - 76);
  ctx.globalAlpha = 1;

  // Top Occasion tag
  ctx.fillStyle = template.accentColor || '#f4b400';
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.026)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(
    `${(employee?.entity || 'SHREYAS MEDIA').toUpperCase()}  ·  ${template.occasion.toUpperCase()}`,
    w / 2,
    h * 0.105
  );

  // Employee portrait circle
  const avatarR = Math.round(Math.min(w, h) * (params.aspectRatio === '16:9' ? 0.17 : 0.165));
  const avatarCy = params.aspectRatio === '16:9' ? h * 0.42 : h * 0.34;
  const avatarCx = w / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 10, 0, Math.PI * 2);
  ctx.fillStyle = template.accentColor || '#f4b400';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.clip();

  if (employee?.dpDataUrl && isSafeImageOrDocUrl(employee.dpDataUrl)) {
    const dpImg = await loadHtmlImage(employee.dpDataUrl);
    if (dpImg) {
      const s = Math.max((avatarR * 2) / dpImg.width, (avatarR * 2) / dpImg.height);
      const dw = dpImg.width * s;
      const dh = dpImg.height * s;
      ctx.drawImage(dpImg, avatarCx - dw / 2, avatarCy - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = employee.dpColor || '#0b57d0';
      ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    }
  } else {
    ctx.fillStyle = employee?.dpColor || '#0b57d0';
    ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    const initials = employee
      ? `${employee.firstName?.[0] || ''}${employee.lastName?.[0] || ''}`.toUpperCase() || 'SM'
      : 'SM';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(avatarR * 0.72)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, avatarCx, avatarCy);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  // Headline
  const headY = avatarCy + avatarR + Math.round(h * 0.085);
  ctx.fillStyle = template.textColor || '#ffffff';
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.056)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  const headLines = wrapCanvasText(ctx, params.headline || 'Celebrating You!', w - 140);
  headLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, w / 2, headY + idx * Math.round(Math.min(w, h) * 0.068));
  });

  // Name & Squad ID subtitle
  const metaY = headY + headLines.slice(0, 2).length * Math.round(Math.min(w, h) * 0.068) + 12;
  if (employee) {
    ctx.fillStyle = template.accentColor || '#f4b400';
    ctx.font = `600 ${Math.round(Math.min(w, h) * 0.03)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      `${getFullName(employee)}  ·  ${employee.squadId}`,
      w / 2,
      metaY
    );
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `400 ${Math.round(Math.min(w, h) * 0.023)}px "DM Sans", sans-serif`;
    ctx.fillText(`${employee.designation} · ${employee.department}`, w / 2, metaY + Math.round(Math.min(w, h) * 0.038));
  }

  // Wish subtext
  const subStartY = metaY + Math.round(Math.min(w, h) * 0.095);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `400 ${Math.round(Math.min(w, h) * 0.028)}px "DM Sans", sans-serif`;
  const subLines = wrapCanvasText(ctx, params.subtext || '', w - 180);
  subLines.slice(0, 4).forEach((ln, idx) => {
    ctx.fillText(ln, w / 2, subStartY + idx * Math.round(Math.min(w, h) * 0.04));
  });

  // Footer
  ctx.fillStyle = template.accentColor || '#f4b400';
  ctx.font = `700 ${Math.round(Math.min(w, h) * 0.022)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(template.footerText || 'SHREYAS MEDIA', w / 2, h - 78);

  return canvas.toDataURL('image/png');
}

export function ContentImageView({
  employees,
  templates,
  gallery,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onSavePoster,
  onDeletePoster,
}: ContentImageViewProps) {
  const [subTab, setSubTab] = useState<'create' | 'templates' | 'gallery'>('create');

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Active' || e.status === 'Draft'),
    [employees]
  );

  // Create Poster state
  const [commandInput, setCommandInput] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    activeEmployees[0]?.id || ''
  );
  const [occasion, setOccasion] = useState<PosterOccasion>('Birthday');
  const [selectedTplId, setSelectedTplId] = useState<string>(
    templates.find((t) => t.occasion === 'Birthday')?.id || templates[0]?.id || ''
  );
  const [aspectRatio, setAspectRatio] = useState<PosterAspectRatio>(
    templates[0]?.aspectRatio || '1:1'
  );
  const [headline, setHeadline] = useState('');
  const [subtext, setSubtext] = useState('');
  const [extraPrompt, setExtraPrompt] = useState('');
  const [useRefImage, setUseRefImage] = useState(true);
  const [useEmpPhoto, setUseEmpPhoto] = useState(true);

  const [brandedPreviewUrl, setBrandedPreviewUrl] = useState('');
  const [aiImageUrl, setAiImageUrl] = useState('');
  const [previewMode, setPreviewMode] = useState<'branded' | 'ai'>('branded');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [toast, setToast] = useState('');

  // Template Modal state
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplOccasion, setTplOccasion] = useState<PosterOccasion>('Birthday');
  const [tplRatio, setTplRatio] = useState<PosterAspectRatio>('1:1');
  const [tplPrimary, setTplPrimary] = useState('#0b1933');
  const [tplAccent, setTplAccent] = useState('#f4b400');
  const [tplText, setTplText] = useState('#ffffff');
  const [tplStylePrompt, setTplStylePrompt] = useState('');
  const [tplHeadline, setTplHeadline] = useState('Happy Birthday, {{FIRST_NAME}}!');
  const [tplSubtext, setTplSubtext] = useState('');
  const [tplFooter, setTplFooter] = useState('SHREYAS MEDIA');
  const [tplRefDataUrl, setTplRefDataUrl] = useState<string | undefined>(undefined);
  const [tplRefName, setTplRefName] = useState<string | undefined>(undefined);
  const refInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const selectedEmployee =
    employees.find((e) => e.id === selectedEmpId) || null;
  const selectedTemplate =
    templates.find((t) => t.id === selectedTplId) || templates[0] || null;

  const masterMode=Boolean(isSafeImageOrDocUrl(selectedTemplate?.referenceImageDataUrl));
  const anniversaryYears=selectedEmployee?completedYearsAt(selectedEmployee.joiningDate):0;
  // Populate headline/subtext automatically when employee or template changes
  useEffect(() => {
    if (!selectedTemplate) return;
    setOccasion(selectedTemplate.occasion);setAiImageUrl('');setPreviewMode('branded');
    setHeadline(interpolatePosterText(selectedTemplate.headlineTemplate, selectedEmployee));
    setSubtext(interpolatePosterText(selectedTemplate.subtextTemplate, selectedEmployee));
    setAspectRatio(selectedTemplate.aspectRatio);
  }, [selectedEmpId, selectedTplId, selectedTemplate, selectedEmployee]);

  // Re-render instant branded preview canvas whenever inputs change
  useEffect(() => {
    if (!selectedTemplate) return;
    let cancelled = false;
    void renderBrandedPosterToPng({
      template: selectedTemplate,
      employee: selectedEmployee,
      headline,
      subtext,
      aspectRatio,
    }).then((url) => {
      if (!cancelled && url) setBrandedPreviewUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedTemplate, selectedEmployee, headline, subtext, aspectRatio]);

  const handleApplyCommand = () => {
    if (!commandInput.trim()) return;
    const { employee, occasion: matchedOcc } = parsePosterCommand(commandInput, employees);
    if (employee) {
      setSelectedEmpId(employee.id);
    }
    if (matchedOcc) {
      setOccasion(matchedOcc);
      const matchTpl = templates.find((t) => t.occasion === matchedOcc);
      if (matchTpl) setSelectedTplId(matchTpl.id);
    }
    setExtraPrompt(commandInput.trim());
    if (employee || matchedOcc) {
      showToast(
        `Selected ${employee ? `${getFullName(employee)} (${employee.squadId})` : 'squad'}${
          matchedOcc ? ` · ${matchedOcc}` : ''
        }`
      );
    } else {
      showToast('Added your prompt note — pick a Squad ID below if needed.');
    }
  };

  const handleGenerateAiPoster = async () => {
    if (!selectedTemplate) return;
    if(masterMode&&(!selectedEmployee||!isSafeImageOrDocUrl(selectedEmployee.dpDataUrl))){setGenError('Select a squad member with an uploaded profile photograph.');return;}
    if(masterMode&&selectedTemplate.occasion==='Work Anniversary'&&anniversaryYears<1){setGenError('A valid joining date and at least one completed year are required.');return;}
    setGenerating(true);
    setGenError('');
    try {
      const empInfo = selectedEmployee
        ? `Employee Name: ${getFullName(selectedEmployee)} (Nickname: ${selectedEmployee.nickname || 'N/A'}), Squad ID: ${selectedEmployee.squadId}, Role: ${selectedEmployee.designation}, Department: ${selectedEmployee.department}, Entity: ${selectedEmployee.entity}.`
        : 'Audience: Shreyas Media Squad.';

      const finalPrompt = masterMode ? [
        "Edit the FIRST attached image as the complete company master artwork, not a style reference. Replace only the original employee portrait with the SECOND image, preserving the new employee likeness and original composition. Keep typography, positions, colors, texture, visual hierarchy, company logos and all unchanged text exactly as in the master. Never overlay a generic avatar, border, title or greeting.",
        `Replace name with ${selectedEmployee?getFullName(selectedEmployee):""} and designation with ${selectedEmployee?.designation||""}.`,
        selectedTemplate.occasion==="Work Anniversary"?`Replace the year count with ${anniversaryYears} ${anniversaryYears===1?"YEAR":"YEARS"} and update the original anniversary hashtag to ${anniversaryHashtag(anniversaryYears)}. Preserve the rest of the original copy.`:"Replace only the personal details appropriate to the occasion; preserve all other existing copy.",
      ].join("\n") : [
        `Design a high-resolution, print-quality ${occasion} celebration poster for Shreyas Media.`,
        `Design Style Reference: ${selectedTemplate.stylePrompt}`,
        `Color Palette: Primary ${selectedTemplate.primaryColor}, Accent ${selectedTemplate.accentColor}, Text ${selectedTemplate.textColor}.`,
        empInfo,
        `Exact Headline Text to feature cleanly: "${headline}"`,
        `Supporting Wish Text: "${subtext}"`,
        `Footer text: "${selectedTemplate.footerText}"`,
        extraPrompt ? `Additional Creative Direction: ${extraPrompt}` : '',
        useEmpPhoto && selectedEmployee?.dpDataUrl
          ? 'Incorporate the attached employee portrait nicely inside a clean stylish frame.'
          : '',
        useRefImage && selectedTemplate.referenceImageDataUrl
          ? 'Closely match the visual aesthetic, colors, layout balance, and texture of the attached style reference image.'
          : '',
        'Ensure crisp typography, accurate spelling, zero watermarks, modern creative media agency look.',
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch('/api/ai-generate-image', {
        method: 'POST',
        signal:AbortSignal.timeout(90000),
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS' },
        body: JSON.stringify({
          prompt: finalPrompt,
          aspectRatio,
          referenceImageDataUrl: (masterMode||useRefImage)
            ? selectedTemplate.referenceImageDataUrl
            : undefined,
          employeePhotoDataUrl: (masterMode||useEmpPhoto) ? selectedEmployee?.dpDataUrl : undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        imageUrl?: string;
        error?: string;
      };
      if (!res.ok || !body.imageUrl) {
        throw new Error(body.error || 'AI poster generation failed.');
      }
      const generatedImage=await loadHtmlImage(body.imageUrl);
      if(!generatedImage)throw Error('The returned image could not be loaded. Try again.');
      const out=document.createElement('canvas');out.width=generatedImage.naturalWidth;out.height=generatedImage.naturalHeight;out.getContext('2d')!.drawImage(generatedImage,0,0);
      setAiImageUrl(out.toDataURL('image/png'));
      setPreviewMode('ai');
      showToast('AI poster generated. Review the result before saving.');
    } catch (err) {
      setGenError(err instanceof Error&&err.name==='TimeoutError'?'Image generation timed out. Try again after checking your Gemini quota.':err instanceof Error ? err.message : 'Unable to generate poster.');
    } finally {
      setGenerating(false);
    }
  };

  const openNewTplModal = () => {
    setEditingTplId(null);
    setTplName('');
    setTplOccasion('Birthday');
    setTplRatio('1:1');
    setTplPrimary('#0b1933');
    setTplAccent('#f4b400');
    setTplText('#ffffff');
    setTplStylePrompt('');
    setTplHeadline('Happy Birthday, {{FIRST_NAME}}!');
    setTplSubtext('Wishing you an amazing year ahead from {{ENTITY}}!');
    setTplFooter('SHREYAS MEDIA');
    setTplRefDataUrl(undefined);
    setTplRefName(undefined);
    setTplModalOpen(true);
  };

  const openEditTplModal = (tpl: PosterTemplate) => {
    setEditingTplId(tpl.id);
    setTplName(tpl.name);
    setTplOccasion(tpl.occasion);
    setTplRatio(tpl.aspectRatio);
    setTplPrimary(tpl.primaryColor);
    setTplAccent(tpl.accentColor);
    setTplText(tpl.textColor);
    setTplStylePrompt(tpl.stylePrompt);
    setTplHeadline(tpl.headlineTemplate);
    setTplSubtext(tpl.subtextTemplate);
    setTplFooter(tpl.footerText);
    setTplRefDataUrl(tpl.referenceImageDataUrl);
    setTplRefName(tpl.referenceImageName);
    setTplModalOpen(true);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) {
      showToast('Please enter a template name.');
      return;
    }
    const payload: Omit<PosterTemplate, 'id' | 'updatedAt'> = {
      name: tplName.trim(),
      occasion: tplOccasion,
      aspectRatio: tplRatio,
      primaryColor: tplPrimary,
      accentColor: tplAccent,
      textColor: tplText,
      stylePrompt: tplStylePrompt.trim(),
      headlineTemplate: tplHeadline.trim(),
      subtextTemplate: tplSubtext.trim(),
      footerText: tplFooter.trim(),
      referenceImageDataUrl: tplRefDataUrl,
      referenceImageName: tplRefName,
    };
    if (editingTplId) {
      onUpdateTemplate(editingTplId, payload);
      showToast(`Updated template "${payload.name}"`);
    } else {
      onAddTemplate(payload);
      showToast(`Created template "${payload.name}"`);
    }
    setTplModalOpen(false);
  };

  const activeDisplayUrl =
    previewMode === 'ai' && aiImageUrl ? aiImageUrl : brandedPreviewUrl;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Content AI · Image Studio</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Birthday &amp; Anniversary Posters
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Configure your Shreyas Media design templates once, then type a Squad ID or pick any teammate to generate instant branded PNGs or AI-crafted posters matching your style.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSubTab('templates');
            openNewTplModal();
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Template</span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 border-b border-[#e5e8ec]">
        {[
          { id: 'create', label: 'Create Poster' },
          { id: 'templates', label: `Design Templates (${templates.length})` },
          { id: 'gallery', label: `Saved Gallery (${gallery.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id as 'create' | 'templates' | 'gallery')}
            className={`relative px-4 py-2.5 text-[14px] font-medium whitespace-nowrap ${
              subTab === tab.id ? 'text-[#0b57d0]' : 'text-[#5f6368] hover:text-[#1f1f1f]'
            }`}
          >
            {tab.label}
            {subTab === tab.id && (
              <motion.span
                layoutId="content-img-tab-line"
                className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t-full bg-[#0b57d0]"
              />
            )}
          </button>
        ))}
      </div>

      {/* CREATE POSTER TAB */}
      {subTab === 'create' && (
        <div className="space-y-5">
          {/* Natural Squad ID Command Bar */}
          <div className="flex flex-col gap-2.5 rounded-[20px] border border-[#c2d7fa] bg-[#f4f8ff] p-4 sm:flex-row sm:items-center">
            <Sparkles className="hidden h-5 w-5 shrink-0 text-[#0b57d0] sm:block" aria-hidden="true" />
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyCommand();
              }}
              placeholder='Try: "Create birthday wishes poster for WMSG0001" or "Work anniversary for WMSG0004"'
              className="h-10 flex-1 rounded-xl border border-[#c2d7fa] bg-white px-3.5 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
            <button
              type="button"
              disabled={generating} onClick={handleApplyCommand}
              className="h-10 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap shrink-0"
            >
              Match Squad ID
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Controls */}
            <section className="space-y-4 rounded-[20px] border border-[#e5e8ec] bg-white p-5 lg:col-span-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Select Squad Member
                  </label>
                  <select
                    disabled={generating} value={selectedEmpId}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  >
                    <option value="">No specific employee</option>
                    {activeEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.squadId} · {getFullName(emp)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">Occasion</label>
                  <select
                    disabled={generating} value={occasion}
                    onChange={(e) => {
                      const nextOcc = e.target.value as PosterOccasion;
                      setOccasion(nextOcc);
                      const matched = templates.find((t) => t.occasion === nextOcc);
                      if (matched) setSelectedTplId(matched.id);
                    }}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  >
                    {POSTER_OCCASIONS.filter(o=>templates.some(t=>t.occasion===o)).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">Design Template</label>
                  <select
                    disabled={generating} value={selectedTplId}
                    onChange={(e) => setSelectedTplId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.occasion})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">Aspect Ratio</label>
                  <select
                    disabled={masterMode} value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as PosterAspectRatio)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  >
                    {POSTER_ASPECT_RATIOS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {masterMode?<div className="rounded-xl border bg-[#f8fafd] p-3 text-sm">Your uploaded artwork is shown unchanged. AI replaces only the portrait and personal details.{selectedTemplate?.occasion==='Work Anniversary'&&selectedEmployee&&<p className="mt-2 font-medium">{anniversaryYears} completed {anniversaryYears===1?'year':'years'} · {anniversaryHashtag(anniversaryYears)}</p>}<p className="mt-2 text-xs text-[#5f6368]">Review the edited artwork before saving.</p></div>:<>
              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Poster Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                />
              </div>

              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">Wish Message</label>
                <textarea
                  rows={3}
                  value={subtext}
                  onChange={(e) => setSubtext(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce2ea] p-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                />
              </div>

              <div>
                <label className="text-[12px] font-medium text-[#5f6368]">
                  Extra AI Style Direction (Optional)
                </label>
                <input
                  type="text"
                  value={extraPrompt}
                  onChange={(e) => setExtraPrompt(e.target.value)}
                  placeholder="e.g. Add subtle film reel accents and warm lighting..."
                  className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-[12.5px] text-[#444746]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={useRefImage}
                    onChange={(e) => setUseRefImage(e.target.checked)}
                    className="h-4 w-4 accent-[#0b57d0]"
                  />
                  <span>Use template reference image</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={useEmpPhoto}
                    onChange={(e) => setUseEmpPhoto(e.target.checked)}
                    className="h-4 w-4 accent-[#0b57d0]"
                  />
                  <span>Pass employee DP photo</span>
                </label>
              </div>

              </>}
              {genError && <p className="text-[12.5px] text-[#b3261e]">{genError}</p>}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={generating || !selectedTemplate}
                  onClick={() => void handleGenerateAiPoster()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-50"
                >
                  <Sparkles
                    className={`h-4 w-4 ${generating ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {generating ? 'Generating AI Poster…' : 'Generate AI Poster'}
                  </span>
                </button>
                {!masterMode&&<button
                  type="button"
                  disabled={masterMode||!brandedPreviewUrl || !selectedTemplate}
                  onClick={() => {
                    if (masterMode||!selectedTemplate || !brandedPreviewUrl) return;
                    onSavePoster({
                      title: `${occasion} — ${selectedEmployee ? getFullName(selectedEmployee) : selectedTemplate.name}`,
                      occasion,
                      employeeId: selectedEmployee?.id,
                      squadId: selectedEmployee?.squadId,
                      employeeName: selectedEmployee ? getFullName(selectedEmployee) : undefined,
                      templateId: selectedTemplate.id,
                      aspectRatio,
                      imageUrl: brandedPreviewUrl,
                      promptUsed: `Instant branded template: ${selectedTemplate.name}`,
                      mode: 'branded-canvas',
                    });
                    showToast('Saved instant branded poster to Gallery');
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#d6dce4] bg-white px-5 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] disabled:opacity-45"
                >
                  <Layers className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                  <span>Save Instant Template Poster</span>
                </button>}
                {aiImageUrl&&selectedTemplate&&<button className="rounded-full border px-4 py-2 text-sm" onClick={()=>{onSavePoster({title:`${occasion} — ${selectedEmployee?getFullName(selectedEmployee):selectedTemplate.name}`,occasion,employeeId:selectedEmployee?.id,squadId:selectedEmployee?.squadId,employeeName:selectedEmployee?getFullName(selectedEmployee):undefined,templateId:selectedTemplate.id,aspectRatio,imageUrl:aiImageUrl,promptUsed:"Reviewed AI poster",mode:"ai"});showToast("Saved to Gallery");}}>Save AI Poster</button>}
              </div>
            </section>

            {/* Preview Canvas */}
            <section className="flex flex-col rounded-[20px] border border-[#e5e8ec] bg-white p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceff3] pb-3.5">
                <div className="inline-flex rounded-full bg-[#f0f4f9] p-1 text-[12px] font-medium">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('branded')}
                    className={`rounded-full px-3 py-1 transition-colors ${
                      previewMode === 'branded'
                        ? 'bg-white text-[#1f1f1f] shadow-sm'
                        : 'text-[#5f6368]'
                    }`}
                  >
                    {masterMode?"Original Master":"Instant Template"}
                  </button>
                  <button
                    type="button"
                    disabled={!aiImageUrl}
                    onClick={() => setPreviewMode('ai')}
                    className={`rounded-full px-3 py-1 transition-colors disabled:opacity-40 ${
                      previewMode === 'ai'
                        ? 'bg-white text-[#0b57d0] shadow-sm'
                        : 'text-[#5f6368]'
                    }`}
                  >
                    AI Generated
                  </button>
                </div>

                {activeDisplayUrl && (!masterMode||previewMode==='ai') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={activeDisplayUrl}
                      download={`${selectedEmployee?.squadId || 'Shreyas'}_${occasion.replace(/\s+/g, '_')}.png`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0b57d0] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#0842a0]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download PNG</span>
                    </a>
                    {selectedEmployee && (
                      <a
                        href={buildWhatsAppHref(
                          selectedEmployee.whatsapp || selectedEmployee.phone,
                          `${headline}\n\n${subtext}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e6f4ea] px-3 text-[12.5px] font-medium text-[#137333]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-1 items-center justify-center rounded-2xl bg-[#f4f6fa] p-4 min-h-[380px]">
                {generating ? (
                  <div className="text-center space-y-2">
                    <Sparkles className="mx-auto h-8 w-8 animate-pulse text-[#0b57d0]" aria-hidden="true" />
                    <p className="font-display text-[16px] font-medium text-[#1f1f1f]">
                      Crafting AI poster matching your template style…
                    </p>
                    <p className="text-[12.5px] text-[#5f6368]">This usually takes a few seconds.</p>
                  </div>
                ) : activeDisplayUrl ? (
                  <img
                    src={activeDisplayUrl}
                    alt={`${occasion} poster preview`}
                    className="max-h-[540px] w-auto rounded-xl border border-[#e5e8ec] shadow-md object-contain"
                  />
                ) : (
                  <ImageIcon className="h-10 w-10 text-[#9aa0a6]" aria-hidden="true" />
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* DESIGN TEMPLATES TAB */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => (
            <article
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white"
            >
              <div
                className="relative flex h-32 items-end p-4"
                style={{
                  background: `linear-gradient(135deg, ${tpl.primaryColor}, #090f1d)`,
                }}
              >
                {isSafeImageOrDocUrl(tpl.referenceImageDataUrl) && (
                  <img
                    src={tpl.referenceImageDataUrl}
                    alt={tpl.name}
                    className="absolute inset-0 h-full w-full object-cover opacity-50"
                  />
                )}
                <div className="relative z-10 flex w-full items-end justify-between gap-2">
                  <div>
                    <span
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: tpl.accentColor }}
                    >
                      {tpl.occasion} · {tpl.aspectRatio}
                    </span>
                    <h3 className="font-display text-[17px] font-semibold text-white">
                      {tpl.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      className="h-4 w-4 rounded-full border border-white/60"
                      style={{ backgroundColor: tpl.primaryColor }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-white/60"
                      style={{ backgroundColor: tpl.accentColor }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <p className="text-[12.5px] text-[#444746] line-clamp-3">
                  {tpl.stylePrompt || tpl.subtextTemplate}
                </p>
                <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#f0f2f5]">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTplId(tpl.id);
                      setOccasion(tpl.occasion);
                      setSubTab('create');
                    }}
                    className="text-[12.5px] font-medium text-[#0b57d0] hover:underline"
                  >
                    Use Template
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditTplModal(tpl)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                      title="Edit template"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTemplate(tpl.id);
                        showToast(`Deleted template "${tpl.name}"`);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                      title="Delete template"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* GALLERY TAB */}
      {subTab === 'gallery' && (
        <div>
          {gallery.length === 0 ? (
            <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
              <ImageIcon className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
              <p className="mt-2 font-display text-[17px] font-medium text-[#1f1f1f]">
                No saved posters yet
              </p>
              <p className="mt-1 text-[13.5px] text-[#5f6368]">
                Generate an AI poster or save an instant branded design to see it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.map((poster) => (
                <article
                  key={poster.id}
                  className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white"
                >
                  <div className="aspect-square w-full overflow-hidden bg-[#f4f6fa]">
                    <img
                      src={poster.imageUrl}
                      alt={poster.title}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-display text-[15px] font-semibold text-[#1f1f1f]">
                          {poster.title}
                        </p>
                        <p className="text-[12px] text-[#5f6368] tabular-nums">
                          {poster.mode === 'ai' ? 'AI Generated' : 'Branded Template'} ·{' '}
                          {poster.aspectRatio}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePoster(poster.id)}
                        className="text-[#9aa0a6] hover:text-[#b3261e]"
                        title="Delete poster"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <a
                        href={poster.imageUrl}
                        download={`${poster.squadId || 'Shreyas'}_${poster.occasion.replace(/\s+/g, '_')}.png`}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-full bg-[#e8f0fe] text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download PNG</span>
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Template Editor Modal */}
      <AnimatePresence>
        {tplModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTplModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.form
              onSubmit={handleSaveTemplate}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.22)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-6 py-4">
                <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                  {editingTplId ? 'Edit Poster Template' : 'Create Design Template'}
                </h2>
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-4 p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="text-[12px] font-medium text-[#5f6368]">Template Name *</label>
                    <input
                      type="text"
                      required
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      placeholder="e.g. Shreyas Gold Birthday 2027"
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Occasion</label>
                    <select
                      value={tplOccasion}
                      onChange={(e) => setTplOccasion(e.target.value as PosterOccasion)}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    >
                      {POSTER_OCCASIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Aspect Ratio</label>
                    <select
                      value={tplRatio}
                      onChange={(e) => setTplRatio(e.target.value as PosterAspectRatio)}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#0b57d0]"
                    >
                      {POSTER_ASPECT_RATIOS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Primary Color</label>
                    <input
                      type="color"
                      value={tplPrimary}
                      onChange={(e) => setTplPrimary(e.target.value)}
                      className="mt-1 h-9 w-full cursor-pointer rounded-xl border border-[#dce2ea] p-1"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Accent Color</label>
                    <input
                      type="color"
                      value={tplAccent}
                      onChange={(e) => setTplAccent(e.target.value)}
                      className="mt-1 h-9 w-full cursor-pointer rounded-xl border border-[#dce2ea] p-1"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Text Color</label>
                    <input
                      type="color"
                      value={tplText}
                      onChange={(e) => setTplText(e.target.value)}
                      className="mt-1 h-9 w-full cursor-pointer rounded-xl border border-[#dce2ea] p-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Upload Reference Background / Brand Style Image (Optional)
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <input
                      ref={refInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const dataUrl = await readFileAsDataUrl(f);
                        setTplRefDataUrl(dataUrl);
                        setTplRefName(f.name);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => refInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-[#f8fafd] px-4 text-[12.5px] font-medium text-[#1f1f1f] hover:bg-[#e8f0fe]"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{tplRefName || 'Upload Style Image'}</span>
                    </button>
                    {tplRefDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setTplRefDataUrl(undefined);
                          setTplRefName(undefined);
                        }}
                        className="text-[12px] text-[#b3261e] hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    AI Design Style Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={tplStylePrompt}
                    onChange={(e) => setTplStylePrompt(e.target.value)}
                    placeholder="Describe the exact mood, lighting, shapes, typography, and brand aesthetic AI should follow..."
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] p-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">
                      Headline Template
                    </label>
                    <input
                      type="text"
                      value={tplHeadline}
                      onChange={(e) => setTplHeadline(e.target.value)}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Footer Text</label>
                    <input
                      type="text"
                      value={tplFooter}
                      onChange={(e) => setTplFooter(e.target.value)}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Wish Subtext Template (supports {'{{NAME}}'}, {'{{FIRST_NAME}}'}, {'{{SQUAD_ID}}'}, {'{{YEARS}}'}, {'{{ENTITY}}'})
                  </label>
                  <textarea
                    rows={2}
                    value={tplSubtext}
                    onChange={(e) => setTplSubtext(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] p-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#eceff3] bg-[#fafbfd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="h-9 rounded-full px-4 text-[13px] font-medium text-[#444746] hover:bg-[#e8edf3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingTplId ? 'Save Template' : 'Create Template'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

package com.example.data.repository

import android.content.Context
import android.net.Uri
import com.example.data.model.ApiResult
import com.example.data.model.BankDetailsSnapshot
import com.example.data.model.EmployeeSession
import com.example.data.model.PostMedia
import com.example.data.model.ReimbursementBill
import com.example.data.model.SquadSnapshot
import com.example.data.model.WorkspaceSnapshot
import com.example.data.remote.HrmsApiService
import com.example.data.remote.HrmsJsonParser
import com.example.data.security.KeystoreCookieJar
import com.example.util.DataUriHelper
import com.example.util.FileTransferManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.ResponseBody
import org.json.JSONArray
import org.json.JSONObject
import retrofit2.Response
import java.io.IOException
import kotlin.math.roundToLong

class HrmsRepository(
    private val context: Context,
    private val api: HrmsApiService,
    private val cookieJar: KeystoreCookieJar,
    private val fileTransferManager: FileTransferManager,
    private val clearImageCache: () -> Unit
) {
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val usernamePattern = Regex("^[a-z0-9][a-z0-9_.-]{2,63}$")

    suspend fun checkSession(): ApiResult<EmployeeSession> = withContext(Dispatchers.IO) {
        if (!cookieJar.hasActiveCookies()) {
            return@withContext ApiResult.Error(
                message = "No active session.",
                statusCode = 401,
                isUnauthorized = true
            )
        }
        executeJsonCall({ api.getSession() }) { raw ->
            HrmsJsonParser.parseSession(raw)
                ?: throw IllegalStateException("Session invalid or wrong account kind.")
        }.also { res ->
            if (res is ApiResult.Error && res.isUnauthorized) {
                cookieJar.clearAll()
            }
        }
    }

    suspend fun login(rawUsername: String, password: String): ApiResult<EmployeeSession> = withContext(Dispatchers.IO) {
        val username = rawUsername.trim().lowercase()
        if (!usernamePattern.matches(username)) {
            return@withContext ApiResult.Error(
                message = "Username must be 3–64 characters using lowercase letters, numbers, '.', '_' or '-'."
            )
        }
        // Do NOT trim password per PR #17 section 3
        if (password.length !in 4..128) {
            return@withContext ApiResult.Error(
                message = "Password must be between 4 and 128 characters."
            )
        }

        val payload = JSONObject().apply {
            put("username", username)
            put("password", password)
        }.toJsonBody()

        executeJsonCall({ api.login(payload) }) { raw ->
            HrmsJsonParser.parseSession(raw)
                ?: throw IllegalStateException("Unexpected sign-in response from HRMS server.")
        }
    }

    /**
     * Revokes server session and immediately wipes all local encrypted cookies,
     * memory image caches, and private cached files even if offline.
     */
    suspend fun logout(): Boolean = withContext(Dispatchers.IO) {
        val serverRevoked = try {
            val res = api.logout()
            res.isSuccessful
        } catch (_: Exception) {
            false
        } finally {
            cookieJar.clearAll()
            fileTransferManager.clearAllCachedFiles()
            clearImageCache()
        }
        serverRevoked
    }

    suspend fun fetchWorkspace(): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        executeJsonCall({ api.getWorkspace() }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response from server.")
        }
    }

    suspend fun updateProfileContact(
        fields: Map<String, String>,
        expectedFields: Map<String, String> = emptyMap()
    ): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        val fieldsJson = JSONObject().apply {
            fields.forEach { (k, v) -> put(k, v) }
        }
        val body = JSONObject().apply {
            put("action", "profile")
            put("fields", fieldsJson)
            if (expectedFields.isNotEmpty()) {
                put("expectedFields", JSONObject().apply {
                    expectedFields.forEach { (k, v) -> put(k, v) }
                })
            }
        }.toJsonBody()

        executeJsonCall({ api.postWorkspace(body) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after profile update.")
        }
    }

    suspend fun uploadProfilePhoto(uri: Uri): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        val compressed = DataUriHelper.encodeCompressedImageDataUri(
            context = context,
            uri = uri,
            maxDimensionPx = 1024,
            maxUriChars = 1_350_000
        )
        val dpDataUrl = compressed.getOrElse {
            return@withContext ApiResult.Error(it.message ?: "Unable to process selected portrait.")
        }
        val body = JSONObject().apply {
            put("action", "profile")
            put("fields", JSONObject().apply {
                put("dpDataUrl", dpDataUrl)
            })
        }.toJsonBody()

        executeJsonCall({ api.postWorkspace(body) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after photo upload.")
        }
    }

    suspend fun submitBankUpdateRequest(
        recordId: String,
        message: String,
        details: BankDetailsSnapshot
    ): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        val body = JSONObject().apply {
            put("action", "request")
            put("record", JSONObject().apply {
                put("id", recordId)
                put("requestType", "bank-update")
                put("message", message.ifBlank { "Please update my salary bank account details." }.take(5000))
                put("requestedBankDetails", JSONObject().apply {
                    put("accountHolderName", details.accountHolderName.trim().take(200))
                    put("accountNumber", details.accountNumber.trim().take(200))
                    put("ifscCode", details.ifscCode.trim().uppercase().take(200))
                    put("bankBranch", details.bankBranch.trim().take(200))
                    put("upiId", details.upiId.trim().take(200))
                })
            })
        }.toJsonBody()

        executeJsonCall({ api.postWorkspace(body) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after bank update request.")
        }
    }

    suspend fun submitLeaveRequest(
        recordId: String,
        leaveType: String,
        fromDate: String,
        toDate: String,
        message: String
    ): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        val body = JSONObject().apply {
            put("action", "request")
            put("record", JSONObject().apply {
                put("id", recordId)
                put("requestType", "leave")
                put("leaveType", leaveType)
                put("leaveFromDate", fromDate.trim())
                put("leaveToDate", toDate.trim())
                put("message", message.ifBlank { "Leave request for $leaveType" }.take(5000))
            })
        }.toJsonBody()

        executeJsonCall({ api.postWorkspace(body) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after leave request.")
        }
    }

    suspend fun submitGeneralHrRequest(
        recordId: String,
        targetTeam: String,
        subject: String,
        message: String
    ): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        val body = JSONObject().apply {
            put("action", "request")
            put("record", JSONObject().apply {
                put("id", recordId)
                put("requestType", "general")
                put("targetTeam", targetTeam)
                put("subject", subject.trim().take(200))
                put("message", message.trim().take(5000))
            })
        }.toJsonBody()

        executeJsonCall({ api.postWorkspace(body) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after HR request.")
        }
    }

    suspend fun submitReimbursement(
        recordId: String,
        type: String,
        amountRupees: Double,
        eventName: String,
        expenseDateTimeIso: String,
        approvedBy: String,
        description: String,
        bills: List<ReimbursementBill>
    ): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        if (!amountRupees.isFinite() || amountRupees <= 0.0 || amountRupees > 100_000_000.0) {
            return@withContext ApiResult.Error("Amount must be a positive number up to ₹10,00,00,000.")
        }
        if (bills.size > 4) {
            return@withContext ApiResult.Error("Maximum 4 bill attachments are allowed per claim.")
        }
        val billsArray = JSONArray().apply {
            bills.forEach { b ->
                put(JSONObject().apply {
                    put("fileName", b.fileName.take(200))
                    put("fileType", b.fileType.take(120))
                    put("dataUrl", b.dataUrl)
                })
            }
        }
        val jsonString = JSONObject().apply {
            put("action", "reimbursement")
            put("record", JSONObject().apply {
                put("id", recordId)
                put("type", type)
                put("amount", amountRupees.roundToLong())
                put("eventName", eventName.trim().take(200))
                put("expenseDateTime", expenseDateTimeIso.trim().take(40))
                put("approvedBy", approvedBy.trim().take(200))
                put("description", description.trim().take(5000))
                put("bills", billsArray)
            })
        }.toString()

        val bytes = jsonString.toByteArray(Charsets.UTF_8)
        if (bytes.size > 14_800_000) {
            return@withContext ApiResult.Error(
                message = "Total claim payload exceeds the 15 MB limit. Please compress or remove an attachment.",
                statusCode = 413,
                isPayloadTooLarge = true
            )
        }

        executeJsonCall({ api.postWorkspace(bytes.toRequestBody(jsonMediaType)) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after reimbursement.")
        }
    }

    suspend fun deletePendingReimbursement(claimId: String): ApiResult<WorkspaceSnapshot> = withContext(Dispatchers.IO) {
        val body = JSONObject().apply {
            put("action", "delete-reimbursement")
            put("id", claimId)
        }.toJsonBody()

        executeJsonCall({ api.postWorkspace(body) }) { raw ->
            HrmsJsonParser.parseWorkspace(raw)
                ?: throw IllegalStateException("Unexpected workspace response after deleting claim.")
        }
    }

    suspend fun fetchSquad(): ApiResult<SquadSnapshot> = withContext(Dispatchers.IO) {
        executeJsonCall({ api.getSquad() }) { raw ->
            HrmsJsonParser.parseSquad(raw)
                ?: throw IllegalStateException("Unexpected Squad response from server.")
        }
    }

    suspend fun toggleFollow(employeeId: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "follow")
            put("id", employeeId)
        })

    suspend fun updateSocialProfile(bio: String?, coverUri: Uri?, clearCover: Boolean = false): ApiResult<SquadSnapshot> =
        withContext(Dispatchers.IO) {
            val payload = JSONObject().apply {
                put("action", "social-profile")
                if (bio != null) put("bio", bio.trim().take(300))
                if (clearCover) {
                    put("cover", "")
                } else if (coverUri != null) {
                    val encoded = DataUriHelper.encodeCompressedImageDataUri(
                        context = context,
                        uri = coverUri,
                        maxDimensionPx = 1200,
                        maxUriChars = 1_350_000
                    ).getOrElse {
                        return@withContext ApiResult.Error(it.message ?: "Unable to compress cover image.")
                    }
                    put("cover", encoded)
                }
            }
            postSquadMutation(payload)
        }

    suspend fun uploadRawSquadMedia(uri: Uri): ApiResult<PostMedia> = withContext(Dispatchers.IO) {
        val payload = fileTransferManager.readRawMediaForUpload(uri).getOrElse {
            return@withContext ApiResult.Error(it.message ?: "Unable to read media file.")
        }
        val rawBody = payload.bytes.toRequestBody(payload.mimeType.toMediaType())
        executeJsonCall({ api.uploadRawSquadMedia(rawBody) }) { raw ->
            HrmsJsonParser.parseUploadedMedia(raw)
                ?: throw IllegalStateException("Server did not return a media ID.")
        }
    }

    suspend fun createSquadPost(
        text: String,
        mediaIds: List<String>,
        tags: List<String> = emptyList(),
        options: List<String> = emptyList(),
        story: Boolean = false
    ): ApiResult<SquadSnapshot> {
        val cleanOptions = options.map { it.trim().take(80) }.filter { it.isNotEmpty() }.distinct().take(6)
        val payload = JSONObject().apply {
            put("action", "post")
            put("text", text.trim().take(3000))
            put("image", "")
            if (mediaIds.isNotEmpty()) put("media", JSONArray(mediaIds.distinct().take(6)))
            if (tags.isNotEmpty()) put("tags", JSONArray(tags.distinct().take(20)))
            if (cleanOptions.size >= 2) put("options", JSONArray(cleanOptions))
            put("story", story)
        }
        return postSquadMutation(payload)
    }

    suspend fun votePoll(postId: String, optionText: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "feed-vote")
            put("id", postId)
            put("option", optionText)
        })

    suspend fun toggleLike(postId: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "like")
            put("id", postId)
        })

    suspend fun reactToPost(postId: String, emoji: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "reaction")
            put("id", postId)
            put("emoji", emoji)
        })

    suspend fun addComment(postId: String, text: String, replyTo: String? = null): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "comment")
            put("id", postId)
            put("text", text.trim().take(1000))
            if (!replyTo.isNullOrBlank()) put("replyTo", replyTo)
        })

    suspend fun repostPost(postId: String, caption: String = ""): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "repost")
            put("id", postId)
            if (caption.isNotBlank()) put("text", caption.trim().take(3000))
        })

    suspend fun toggleSave(postId: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "save")
            put("id", postId)
        })

    suspend fun reportPost(postId: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "report")
            put("id", postId)
        })

    suspend fun editOwnPost(postId: String, newText: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "edit")
            put("id", postId)
            put("text", newText.trim().take(3000))
        })

    suspend fun deleteOwnPost(postId: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "delete")
            put("id", postId)
        })

    suspend fun fetchEngagement(): ApiResult<JSONObject> = withContext(Dispatchers.IO) {
        executeJsonCall({ api.getEngagement() }) { raw -> JSONObject(raw).also { require(it.has("points")) } }
    }

    suspend fun mutateEngagement(payload: JSONObject): ApiResult<JSONObject> = withContext(Dispatchers.IO) {
        val body = payload.toString().toByteArray(Charsets.UTF_8)
        if (body.size > 9_000_000) return@withContext ApiResult.Error("Evidence exceeds request limit.")
        executeJsonCall({ api.postEngagement(body.toRequestBody(jsonMediaType)) }) { raw -> JSONObject(raw).also { require(it.has("points")) } }
    }

    suspend fun notificationAction(notificationId: String, action: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().put("action", action).put("id", notificationId))

    suspend fun markNotificationRead(notificationId: String): ApiResult<SquadSnapshot> =
        postSquadMutation(JSONObject().apply {
            put("action", "notification-read")
            put("id", notificationId)
        })

    private suspend fun postSquadMutation(payload: JSONObject): ApiResult<SquadSnapshot> = withContext(Dispatchers.IO) {
        val bytes = payload.toString().toByteArray(Charsets.UTF_8)
        if (bytes.size > 2_000_000) {
            return@withContext ApiResult.Error(
                message = "Payload exceeds the 2 MB Squad request limit.",
                statusCode = 413,
                isPayloadTooLarge = true
            )
        }
        executeJsonCall({ api.postSquad(bytes.toRequestBody(jsonMediaType)) }) { raw ->
            HrmsJsonParser.parseSquad(raw)
                ?: throw IllegalStateException("Unexpected Squad response after mutation.")
        }
    }

    private suspend fun <T> executeJsonCall(
        call: suspend () -> Response<ResponseBody>,
        parser: suspend (String) -> T
    ): ApiResult<T> {
        return try {
            val response = call()
            val code = response.code()
            val contentType = response.headers()["Content-Type"]

            if (response.isSuccessful) {
                val raw = response.body()?.string().orEmpty()
                if (HrmsJsonParser.isHtmlResponse(raw, contentType)) {
                    return ApiResult.Error(
                        message = "HRMS API returned an HTML page instead of JSON. Verify that the latest Node.js backend is deployed on hrms.shreyasops.com.",
                        statusCode = code
                    )
                }
                ApiResult.Success(parser(raw))
            } else {
                val errRaw = response.errorBody()?.string()
                val fallback = when (code) {
                    400 -> "Request could not be completed. Please review your input."
                    401 -> "Your session has expired or credentials are invalid."
                    403 -> "Access denied or invalid request header."
                    404 -> "The requested item is unavailable or no longer accessible."
                    409 -> "This record was updated in another session. Please refresh and try again."
                    410 -> "This legacy feature has been retired."
                    413 -> "The file or request is too large. Please reduce attachment size."
                    429 -> "Too many sign-in attempts. Please wait before trying again."
                    503 -> "HRMS employee service is temporarily unavailable."
                    in 500..599 -> "HRMS server error (HTTP $code). Please retry shortly."
                    else -> "Request failed (HTTP $code)."
                }
                val parsedMsg = if (HrmsJsonParser.isHtmlResponse(errRaw, contentType)) {
                    fallback
                } else {
                    HrmsJsonParser.parseErrorMessage(errRaw, fallback)
                }
                if (code == 401) {
                    cookieJar.clearAll()
                }
                ApiResult.Error(
                    message = parsedMsg,
                    statusCode = code,
                    isUnauthorized = code == 401,
                    isRateLimited = code == 429,
                    isConflict = code == 409,
                    isGone = code == 410,
                    isPayloadTooLarge = code == 413
                )
            }
        } catch (e: kotlinx.coroutines.CancellationException) { throw e
        } catch (_: IOException) {
            ApiResult.Error(
                message = "Unable to reach hrms.shreyasops.com. Check your internet connection.",
                isNetworkError = true
            )
        } catch (e: Exception) {
            ApiResult.Error(
                message = e.message ?: "Unexpected error communicating with HRMS."
            )
        }
    }

    private fun JSONObject.toJsonBody(): RequestBody = toString().toRequestBody(jsonMediaType)
}

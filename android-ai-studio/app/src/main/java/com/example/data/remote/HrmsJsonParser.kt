package com.example.data.remote

import com.example.BuildConfig
import com.example.data.model.AdminAnnouncement
import com.example.data.model.AssetItem
import com.example.data.model.AssetPhoto
import com.example.data.model.BankDetailsSnapshot
import com.example.data.model.DirectoryMember
import com.example.data.model.DocumentItem
import com.example.data.model.EmployeeProfile
import com.example.data.model.EmployeeRequestItem
import com.example.data.model.EmployeeSession
import com.example.data.model.EntityProjection
import com.example.data.model.InsuranceInfo
import com.example.data.model.NotificationItem
import com.example.data.model.PayslipItem
import com.example.data.model.PayslipLineItem
import com.example.data.model.PollOptionResult
import com.example.data.model.PostComment
import com.example.data.model.PostMedia
import com.example.data.model.ReimbursementBill
import com.example.data.model.ReimbursementItem
import com.example.data.model.RepostSnapshot
import com.example.data.model.SocialMeta
import com.example.data.model.SquadPost
import com.example.data.model.SquadSettings
import com.example.data.model.SquadSnapshot
import com.example.data.model.WorkspaceSnapshot
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI

/**
 * Exact schema parser for PR #17 HRMS API JSON projections.
 * - Rejects HTML responses on API URLs (misconfigured deployment guard).
 * - Tolerates missing optional fields / legacy nulls without fabricating financial figures.
 * - Strictly validates session.kind == "employee" and HTTPS-only external links.
 */
object HrmsJsonParser {

    private val BASE_URL = BuildConfig.HRMS_BASE_URL.trimEnd('/')

    fun isHtmlResponse(raw: String?, contentType: String?): Boolean {
        if (contentType?.contains("text/html", ignoreCase = true) == true) return true
        val sample = raw?.trimStart()?.take(64)?.lowercase().orEmpty()
        return sample.startsWith("<!doctype") || sample.startsWith("<html")
    }

    fun parseErrorMessage(raw: String?, fallback: String): String {
        if (raw.isNullOrBlank()) return fallback
        return try {
            val obj = JSONObject(raw)
            obj.optString("error").takeIf { it.isNotBlank() && it != "null" }
                ?: obj.optString("message").takeIf { it.isNotBlank() && it != "null" }
                ?: fallback
        } catch (_: Exception) {
            fallback
        }
    }

    fun parseSession(raw: String): EmployeeSession? {
        val root = safeObject(raw) ?: return null
        val s = root.optJSONObject("session") ?: return null
        val kind = s.optString("kind")
        if (!kind.equals("employee", ignoreCase = false)) return null
        val employeeId = s.optString("employeeId")
        if (employeeId.isBlank()) return null
        return EmployeeSession(
            kind = kind,
            username = s.optString("username"),
            employeeId = employeeId,
            displayName = s.optString("displayName"),
            role = s.optString("role")
        )
    }

    fun parseWorkspace(raw: String): WorkspaceSnapshot? {
        val root = safeObject(raw) ?: return null
        val empObj = root.optJSONObject("employee") ?: return null

        val employee = EmployeeProfile(
            id = empObj.str("id"),
            squadId = empObj.str("squadId"),
            entity = empObj.str("entity"),
            department = empObj.str("department"),
            designation = empObj.str("designation"),
            employmentType = empObj.str("employmentType"),
            status = empObj.str("status").ifBlank { "Active" },
            dpColor = empObj.str("dpColor"),
            dpDataUrl = empObj.str("dpDataUrl"),
            firstName = empObj.str("firstName"),
            lastName = empObj.str("lastName"),
            nickname = empObj.str("nickname"),
            email = empObj.str("email"),
            companyEmail = empObj.str("companyEmail"),
            phone = empObj.str("phone"),
            currentAddress = empObj.str("currentAddress"),
            emergencyContactName = empObj.str("emergencyContactName"),
            emergencyPhone = empObj.str("emergencyPhone"),
            bloodGroup = empObj.str("bloodGroup"),
            joiningDate = empObj.str("joiningDate"),
            accountHolderName = empObj.str("accountHolderName"),
            accountNumber = empObj.str("accountNumber"),
            ifscCode = empObj.str("ifscCode"),
            bankBranch = empObj.str("bankBranch"),
            upiId = empObj.str("upiId")
        )
        if (employee.id.isBlank()) return null

        val entities = parseEntities(root.optJSONArray("entities"))
        val payslips = parsePayslips(empObj.optJSONArray("payslips"))
        val insurance = empObj.optJSONObject("insurance")?.let { parseInsurance(it) }
        val documents = parseDocuments(empObj.optJSONArray("documents"))
        val assets = parseAssets(empObj.optJSONArray("assets"))
        val requests = parseEmployeeRequests(root.optJSONArray("employeeRequests"))
        val reimbursements = parseReimbursements(root.optJSONArray("reimbursements"))

        return WorkspaceSnapshot(
            employee = employee,
            entities = entities,
            payslips = payslips,
            insurance = insurance,
            documents = documents,
            assets = assets,
            employeeRequests = requests,
            reimbursements = reimbursements,
            updatedAt = root.str("updatedAt")
        )
    }

    private fun parseEntities(array: JSONArray?): List<EntityProjection> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                add(
                    EntityProjection(
                        id = o.str("id"),
                        name = o.str("name"),
                        legalName = o.str("legalName"),
                        logoDataUrl = o.str("logoDataUrl"),
                        address = o.str("address")
                    )
                )
            }
        }
    }

    private fun parsePayslips(array: JSONArray?): List<PayslipItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val status = o.str("status")
                // Server already excludes Draft & Reversed; enforce defensively as well.
                if (status.equals("Draft", true) || status.equals("Reversed", true)) continue
                add(
                    PayslipItem(
                        id = o.str("id").ifBlank { "payslip_$i" },
                        month = o.str("month"),
                        payDate = o.str("payDate"),
                        generatedAt = o.str("generatedAt"),
                        status = status.ifBlank { "Pending" },
                        paymentMode = o.optStr("paymentMode"),
                        transactionId = o.optStr("transactionId"),
                        paymentConfirmedAt = o.optStr("paymentConfirmedAt"),
                        paymentConfirmedBy = o.optStr("paymentConfirmedBy"),
                        totalDaysInMonth = o.optDoubleOrNull("totalDaysInMonth"),
                        workingDays = o.optDoubleSafe("workingDays"),
                        paidDays = o.optDoubleOrNull("paidDays"),
                        lopDays = o.optDoubleSafe("lopDays"),
                        grossSalary = o.optDoubleSafe("grossSalary"),
                        basicSalary = o.optDoubleSafe("basicSalary"),
                        hra = o.optDoubleSafe("hra"),
                        otherAllowances = o.optDoubleSafe("otherAllowances"),
                        employeePf = o.optDoubleSafe("employeePf"),
                        employerPf = o.optDoubleSafe("employerPf"),
                        tds = o.optDoubleSafe("tds"),
                        pt = o.optDoubleSafe("pt"),
                        lopDeduction = o.optDoubleSafe("lopDeduction"),
                        advanceDeduction = o.optDoubleSafe("advanceDeduction"),
                        totalDeductions = o.optDoubleSafe("totalDeductions"),
                        netSalary = o.optDoubleSafe("netSalary"),
                        advanceSkipped = o.optBoolean("advanceSkipped", false),
                        isFinalSettlement = o.optBoolean("isFinalSettlement", false),
                        additions = parseLineItems(o.optJSONArray("additions")),
                        customDeductions = parseLineItems(o.optJSONArray("customDeductions")),
                        entityName = o.optStr("entityName"),
                        entityLegalName = o.optStr("entityLegalName"),
                        entityAddress = o.optStr("entityAddress"),
                        entityLogoDataUrl = o.optStr("entityLogoDataUrl"),
                        entitySignatoryName = o.optStr("entitySignatoryName"),
                        entitySignatoryDesignation = o.optStr("entitySignatoryDesignation"),
                        entitySignatoryEmail = o.optStr("entitySignatoryEmail"),
                        entityStampDataUrl = o.optStr("entityStampDataUrl"),
                        entitySignatureDataUrl = o.optStr("entitySignatureDataUrl")
                    )
                )
            }
        }
    }

    private fun parseLineItems(array: JSONArray?): List<PayslipLineItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                add(
                    PayslipLineItem(
                        id = o.str("id").ifBlank { "li_$i" },
                        label = o.str("label"),
                        amount = o.optDoubleSafe("amount")
                    )
                )
            }
        }
    }

    private fun parseInsurance(o: JSONObject): InsuranceInfo {
        return InsuranceInfo(
            provider = o.str("provider"),
            policyNumber = o.str("policyNumber"),
            memberId = o.str("memberId"),
            planType = o.str("planType"),
            validFrom = o.str("validFrom"),
            validTill = o.str("validTill"),
            tpaContact = o.str("tpaContact"),
            insuredName = o.str("insuredName"),
            gender = o.str("gender"),
            supportEmail = o.str("supportEmail"),
            sumInsured = o.optDoubleSafe("sumInsured"),
            age = if (o.has("age") && !o.isNull("age")) o.optInt("age") else null,
            cardFileName = o.str("cardFileName"),
            cardMimeType = o.str("cardMimeType"),
            cardUploadedAt = o.str("cardUploadedAt"),
            cardDataUrl = o.str("cardDataUrl")
        )
    }

    private fun parseDocuments(array: JSONArray?): List<DocumentItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                add(
                    DocumentItem(
                        id = o.str("id").ifBlank { "doc_$i" },
                        name = o.str("name"),
                        docNumber = o.str("docNumber"),
                        category = o.str("category").ifBlank { "Other" },
                        fileName = o.str("fileName"),
                        fileType = o.str("fileType"),
                        fileDataUrl = o.str("fileDataUrl"),
                        uploadedAt = o.str("uploadedAt")
                    )
                )
            }
        }
    }

    private fun parseAssets(array: JSONArray?): List<AssetItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val photosArr = o.optJSONArray("photos")
                val photos = buildList {
                    if (photosArr != null) {
                        for (p in 0 until photosArr.length()) {
                            val po = photosArr.optJSONObject(p) ?: continue
                            add(AssetPhoto(po.str("id"), po.str("name"), po.str("dataUrl")))
                        }
                    }
                }
                add(
                    AssetItem(
                        id = o.str("id").ifBlank { "asset_$i" },
                        assetType = o.str("assetType"),
                        assetName = o.str("assetName"),
                        serialNumber = o.str("serialNumber"),
                        simNumber = o.str("simNumber"),
                        mobileNumber = o.str("mobileNumber"),
                        carrier = o.str("carrier"),
                        givenDate = o.str("givenDate"),
                        photos = photos,
                        remarks = o.str("remarks"),
                        status = o.str("status").ifBlank { "Assigned" },
                        handoverDate = o.str("handoverDate"),
                        handoverNotes = o.str("handoverNotes")
                    )
                )
            }
        }
    }

    private fun parseEmployeeRequests(array: JSONArray?): List<EmployeeRequestItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                add(
                    EmployeeRequestItem(
                        id = o.str("id").ifBlank { "req_$i" },
                        employeeId = o.str("employeeId"),
                        squadId = o.str("squadId"),
                        employeeName = o.str("employeeName"),
                        entity = o.str("entity"),
                        department = o.str("department"),
                        requestType = o.str("requestType"),
                        targetTeam = o.str("targetTeam"),
                        subject = o.str("subject"),
                        message = o.str("message"),
                        status = o.str("status").ifBlank { "Pending" },
                        createdAt = o.str("createdAt"),
                        updatedAt = o.str("updatedAt"),
                        reviewRemarks = o.str("reviewRemarks"),
                        reviewedAt = o.str("reviewedAt"),
                        currentBankDetails = o.optJSONObject("currentBankDetails")?.let { parseBankSnapshot(it) },
                        requestedBankDetails = o.optJSONObject("requestedBankDetails")?.let { parseBankSnapshot(it) },
                        leaveType = o.str("leaveType"),
                        leaveFromDate = o.str("leaveFromDate"),
                        leaveToDate = o.str("leaveToDate"),
                        leaveDays = o.optDoubleOrNull("leaveDays")
                    )
                )
            }
        }
    }

    private fun parseBankSnapshot(o: JSONObject): BankDetailsSnapshot {
        return BankDetailsSnapshot(
            accountHolderName = o.str("accountHolderName"),
            accountNumber = o.str("accountNumber"),
            ifscCode = o.str("ifscCode"),
            bankBranch = o.str("bankBranch"),
            upiId = o.str("upiId")
        )
    }

    private fun parseReimbursements(array: JSONArray?): List<ReimbursementItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val billsArr = o.optJSONArray("bills")
                val bills = buildList {
                    if (billsArr != null) {
                        for (b in 0 until billsArr.length()) {
                            val bo = billsArr.optJSONObject(b) ?: continue
                            add(
                                ReimbursementBill(
                                    id = bo.str("id").ifBlank { "bill_$b" },
                                    fileName = bo.str("fileName"),
                                    fileType = bo.str("fileType"),
                                    dataUrl = bo.str("dataUrl"),
                                    uploadedAt = bo.str("uploadedAt")
                                )
                            )
                        }
                    }
                }
                add(
                    ReimbursementItem(
                        id = o.str("id").ifBlank { "reimb_$i" },
                        employeeId = o.str("employeeId"),
                        squadId = o.str("squadId"),
                        employeeName = o.str("employeeName"),
                        entity = o.str("entity"),
                        department = o.str("department"),
                        type = o.str("type").ifBlank { "Other" },
                        amount = o.optDoubleSafe("amount"),
                        description = o.str("description"),
                        eventName = o.str("eventName"),
                        expenseDateTime = o.str("expenseDateTime"),
                        approvedBy = o.str("approvedBy"),
                        bills = bills,
                        status = o.str("status").ifBlank { "Pending" },
                        createdAt = o.str("createdAt"),
                        updatedAt = o.str("updatedAt"),
                        reviewRemarks = o.str("reviewRemarks"),
                        reviewedAt = o.str("reviewedAt")
                    )
                )
            }
        }
    }

    fun parseSquad(raw: String): SquadSnapshot? {
        val root = safeObject(raw) ?: return null
        val people = parsePeople(root.optJSONArray("people"))
        val notifications = parseNotifications(root.optJSONArray("notifications"))
        val following = parseStringSet(root.optJSONArray("following"))
        val followers = parseStringSet(root.optJSONArray("followers"))
        val blocked = parseStringSet(root.optJSONArray("blocked"))
        val announcements = parseAnnouncements(root.optJSONArray("announcements"))
        val settingsObj = root.optJSONObject("settings")
        val settings = if (settingsObj != null) {
            SquadSettings(
                version = settingsObj.str("version"),
                url = sanitizeHttpsUrl(settingsObj.str("url")).orEmpty(),
                notes = settingsObj.str("notes"),
                mandatory = settingsObj.optBoolean("mandatory", false),
                posting = settingsObj.optBoolean("posting", true),
                pushConfigured = settingsObj.optBoolean("pushConfigured", false),
                employeeFeedPosting = settingsObj.optBoolean("employeeFeedPosting", false)
            )
        } else {
            SquadSettings()
        }
        val posts = parsePosts(root.optJSONArray("posts"))

        return SquadSnapshot(
            people = people,
            notifications = notifications,
            following = following,
            followers = followers,
            announcements = announcements,
            settings = settings,
            posts = posts,
            blocked = blocked
        )
    }

    private fun parsePeople(array: JSONArray?): List<DirectoryMember> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val id = o.str("id")
                if (id.isBlank()) continue
                val soc = o.optJSONObject("social")
                add(
                    DirectoryMember(
                        id = id,
                        name = o.str("name"),
                        username = o.str("username").ifBlank { soc?.str("username").orEmpty() },
                        designation = o.str("designation"),
                        department = o.str("department"),
                        company = o.str("company"),
                        photo = o.str("photo"),
                        email = o.str("email"),
                        whatsapp = o.str("whatsapp"),
                        birthday = o.optBoolean("birthday", false),
                        anniversary = o.optBoolean("anniversary", false),
                        joined = o.str("joined"),
                        role = o.str("role"),
                        social = if (soc != null) {
                            SocialMeta(
                                bio = soc.str("bio"),
                                cover = soc.str("cover"),
                                followers = soc.optInt("followers", 0),
                                following = soc.optInt("following", 0)
                            )
                        } else SocialMeta()
                    )
                )
            }
        }
    }

    private fun parsePosts(array: JSONArray?): List<SquadPost> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val id = o.str("id")
                if (id.isBlank()) continue

                val media = parsePostMediaList(o.optJSONArray("media"))
                val tags = parseStringList(o.optJSONArray("tags"))
                val options = parseStringList(o.optJSONArray("options"))

                val reactionsObj = o.optJSONObject("reactions")
                val reactions = buildMap {
                    if (reactionsObj != null) {
                        val keys = reactionsObj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            val v = reactionsObj.optInt(k, 0)
                            if (v > 0) put(k, v)
                        }
                    }
                }

                val pollArr = o.optJSONArray("poll")
                val poll = buildList {
                    if (pollArr != null) {
                        for (p in 0 until pollArr.length()) {
                            val po = pollArr.optJSONObject(p) ?: continue
                            add(PollOptionResult(po.str("option"), po.optInt("count", 0)))
                        }
                    }
                }

                val commentsArr = o.optJSONArray("comments")
                val comments = buildList {
                    if (commentsArr != null) {
                        for (c in 0 until commentsArr.length()) {
                            val co = commentsArr.optJSONObject(c) ?: continue
                            add(
                                PostComment(
                                    id = co.str("id").ifBlank { "c_$c" },
                                    authorId = co.str("authorId"),
                                    text = co.str("text"),
                                    createdAt = co.str("createdAt"),
                                    replyTo = co.optStr("replyTo")
                                )
                            )
                        }
                    }
                }

                val repostObj = o.optJSONObject("repost")
                val repost = repostObj?.let { ro ->
                    RepostSnapshot(
                        id = ro.str("id"),
                        authorId = ro.str("authorId"),
                        text = ro.str("text"),
                        image = ro.str("image"),
                        media = parsePostMediaList(ro.optJSONArray("media"))
                    )
                }

                val authorId = o.str("authorId")
                add(
                    SquadPost(
                        id = id,
                        authorId = authorId,
                        official = o.optBoolean("official", authorId == "official"),
                        pinned = o.optBoolean("pinned", false),
                        text = o.str("text"),
                        image = o.str("image"),
                        media = media,
                        tags = tags,
                        options = options,
                        story = o.optBoolean("story", false),
                        createdAt = o.str("createdAt"),
                        expires = o.str("expires"),
                        expiresAtMillis = com.example.util.EphemeralStoryStore.parseServerCreatedMillis(o.str("expires")) ?: 0L,
                        likes = o.optInt("likes", 0),
                        liked = o.optBoolean("liked", false),
                        saved = o.optBoolean("saved", false),
                        reactions = reactions,
                        myReaction = o.optStr("myReaction"),
                        poll = poll,
                        myVote = o.optStr("myVote"),
                        comments = comments,
                        repostOf = o.optStr("repostOf"),
                        repost = repost,
                        authorName = o.str("authorName").ifBlank { o.optJSONObject("author")?.str("name").orEmpty() },
                        authorUsername = o.str("authorUsername").ifBlank { o.optJSONObject("author")?.str("username").orEmpty() },
                        authorPhoto = o.str("authorPhoto").ifBlank { o.optJSONObject("author")?.str("photo").orEmpty() },
                        authorRole = o.str("authorRole").ifBlank {
                            o.str("role").ifBlank { o.optJSONObject("author")?.str("role").orEmpty() }
                        }
                    )
                )
            }
        }
    }

    private fun parsePostMediaList(array: JSONArray?): List<PostMedia> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val mo = array.optJSONObject(i) ?: continue
                val id = mo.str("id")
                val mime = mo.str("mime")
                if (id.isNotBlank()) {
                    add(
                        PostMedia(
                            id = id,
                            mime = mime.ifBlank { "image/jpeg" },
                            url = "$BASE_URL/api/employee/squad-media/$id"
                        )
                    )
                }
            }
        }
    }

    fun parseUploadedMedia(raw: String): PostMedia? {
        val obj = safeObject(raw) ?: return null
        val id = obj.str("id")
        val mime = obj.str("mime")
        if (id.isBlank()) return null
        return PostMedia(
            id = id,
            mime = mime.ifBlank { "image/jpeg" },
            url = "$BASE_URL/api/employee/squad-media/$id"
        )
    }

    fun parseNotifications(array: JSONArray?): List<NotificationItem> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val id = o.str("id")
                if (id.isBlank()) continue
                val route = o.str("route")
                // Exclude any legacy chat or Squad Life routes defensively
                if (route.equals("chat", true) || route.equals("messages", true)) continue
                add(
                    NotificationItem(
                        id = id,
                        title = o.str("title"),
                        text = o.str("text"),
                        createdAt = o.str("createdAt"),
                        route = route,
                        targetId = o.str("targetId"),
                        read = o.optBoolean("read", false),
                        image = o.str("image"),
                        link = sanitizeHttpsUrl(o.str("link")).orEmpty(),
                        kind = o.str("kind"),
                        archivedAt = if(o.isNull("archivedAt")) "" else o.str("archivedAt"),
                        historyHidden = o.optBoolean("historyHidden", false)
                    )
                )
            }
        }
    }

    private fun parseAnnouncements(array: JSONArray?): List<AdminAnnouncement> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val o = array.optJSONObject(i) ?: continue
                val id = o.str("id")
                if (id.isBlank()) continue
                add(
                    AdminAnnouncement(
                        id = id,
                        kind = o.str("kind").ifBlank { "notification" },
                        title = o.str("title"),
                        text = o.str("text"),
                        image = o.str("image"),
                        link = sanitizeHttpsUrl(o.str("link")).orEmpty(),
                        route = o.str("route"),
                        target = o.str("target").ifBlank { "all" },
                        value = o.str("value"),
                        start = o.str("start"),
                        end = o.str("end"),
                        frequency = o.str("frequency").ifBlank { "once" },
                        pinned = o.optBoolean("pinned", false),
                        enabled = o.optBoolean("enabled", true),
                        push = o.optBoolean("push", false),
                        createdAt = o.str("createdAt")
                    )
                )
            }
        }
    }

    fun sanitizeHttpsUrl(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        return try {
            val uri = URI(trimmed)
            if (uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank()) {
                trimmed
            } else null
        } catch (_: Exception) {
            null
        }
    }

    fun isServerVersionNewer(installedVersion: String, serverVersion: String): Boolean {
        if (serverVersion.isBlank()) return false
        val installed = installedVersion.trim().removePrefix("v").split(".").map { it.toIntOrNull() ?: 0 }
        val server = serverVersion.trim().removePrefix("v").split(".").map { it.toIntOrNull() ?: 0 }
        val maxLen = maxOf(installed.size, server.size)
        for (i in 0 until maxLen) {
            val a = installed.getOrElse(i) { 0 }
            val b = server.getOrElse(i) { 0 }
            if (b > a) return true
            if (b < a) return false
        }
        return false
    }

    private fun parseStringSet(array: JSONArray?): Set<String> = parseStringList(array).toSet()

    private fun parseStringList(array: JSONArray?): List<String> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val s = array.optString(i, "").trim()
                if (s.isNotEmpty() && s != "null") add(s)
            }
        }
    }

    private fun safeObject(raw: String): JSONObject? {
        return try {
            val t = raw.trim()
            if (t.startsWith("{")) JSONObject(t) else null
        } catch (_: Exception) {
            null
        }
    }

    private fun JSONObject.str(key: String): String {
        if (!has(key) || isNull(key)) return ""
        val v = optString(key, "")
        return if (v == "null") "" else v
    }

    private fun JSONObject.optStr(key: String): String? {
        val s = str(key)
        return s.takeIf { it.isNotBlank() }
    }

    private fun JSONObject.optDoubleSafe(key: String): Double {
        if (!has(key) || isNull(key)) return 0.0
        val v = optDouble(key, Double.NaN)
        return if (v.isFinite()) v else 0.0
    }

    private fun JSONObject.optDoubleOrNull(key: String): Double? {
        if (!has(key) || isNull(key)) return null
        val v = optDouble(key, Double.NaN)
        return if (v.isFinite()) v else null
    }
}

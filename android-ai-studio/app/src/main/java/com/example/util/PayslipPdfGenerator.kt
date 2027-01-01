package com.example.util

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import androidx.core.content.FileProvider
import com.example.data.model.EmployeeProfile
import com.example.data.model.EntityProjection
import com.example.data.model.PayslipItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.text.NumberFormat
import java.util.Locale

/**
 * Generates an official local printable PDF from stored HRMS payslip data.
 * Never recomputes or modifies stored salary amounts; renders server-provided
 * entity metadata, earnings, deductions, net salary, and optional stamp/signature.
 */
object PayslipPdfGenerator {

    private val inrFormat = NumberFormat.getNumberInstance(Locale("en", "IN")).apply {
        maximumFractionDigits = 2
        minimumFractionDigits = 0
    }

    fun formatInr(amount: Double): String = "₹${inrFormat.format(amount)}"

    suspend fun generatePayslipPdf(
        context: Context,
        employee: EmployeeProfile,
        payslip: PayslipItem,
        entity: EntityProjection?
    ): Result<DownloadedFile> = withContext(Dispatchers.IO) {
        val doc = PdfDocument()
        try {
            val pageWidth = 595 // A4 @ 72dpi
            val pageHeight = 842
            val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create()
            val page = doc.startPage(pageInfo)
            val canvas: Canvas = page.canvas

            val bgPaint = Paint().apply { color = Color.WHITE }
            canvas.drawRect(0f, 0f, pageWidth.toFloat(), pageHeight.toFloat(), bgPaint)

            val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#101113")
                textSize = 18f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            }
            val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#4A5058")
                textSize = 10f
            }
            val sectionPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#101113")
                textSize = 11.5f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            }
            val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#333840")
                textSize = 10.5f
            }
            val valuePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#101113")
                textSize = 10.5f
                typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
                textAlign = Paint.Align.RIGHT
            }
            val linePaint = Paint().apply {
                color = Color.parseColor("#D8DCE2")
                strokeWidth = 1f
            }
            val accentBarPaint = Paint().apply {
                color = Color.parseColor("#101113")
            }

            val margin = 40f
            var y = 44f

            // Entity Logo (from payslip snapshot or matching entity projection)
            val logoUri = payslip.entityLogoDataUrl?.takeIf { it.isNotBlank() } ?: entity?.logoDataUrl
            var textStartX = margin
            val decodedLogo = DataUriHelper.decodeSafeDataUri(logoUri, DataUriHelper.ALLOWED_IMAGE_MIMES)
            if (decodedLogo != null) {
                val bmp = BitmapFactory.decodeByteArray(decodedLogo.bytes, 0, decodedLogo.bytes.size)
                if (bmp != null) {
                    val dst = Rect(margin.toInt(), 36, (margin + 52).toInt(), 88)
                    canvas.drawBitmap(bmp, null, dst, null)
                    bmp.recycle()
                    textStartX = margin + 64f
                }
            }

            val orgName = payslip.entityLegalName?.ifBlank { null }
                ?: payslip.entityName?.ifBlank { null }
                ?: entity?.legalName?.ifBlank { null }
                ?: entity?.name?.ifBlank { null }
                ?: employee.entity.ifBlank { "Shreyas Squad" }

            canvas.drawText(orgName, textStartX, y + 12f, titlePaint)
            val orgAddress = payslip.entityAddress?.ifBlank { null } ?: entity?.address.orEmpty()
            if (orgAddress.isNotBlank()) {
                canvas.drawText(orgAddress.take(90), textStartX, y + 28f, subPaint)
            }
            val slipTitle = if (payslip.isFinalSettlement) {
                "FINAL SETTLEMENT PAYSLIP — ${payslip.month}"
            } else {
                "SALARY SLIP — ${payslip.month}"
            }
            canvas.drawText(slipTitle, textStartX, y + 44f, sectionPaint)

            y = 108f
            canvas.drawLine(margin, y, pageWidth - margin, y, linePaint)
            y += 20f

            // Employee Details Grid
            drawKeyVal(canvas, margin, y, "Employee Name", employee.fullName, labelPaint, sectionPaint)
            drawKeyVal(canvas, 315f, y, "Employee ID", employee.id, labelPaint, sectionPaint)
            y += 18f
            drawKeyVal(canvas, margin, y, "Squad ID", employee.squadId.ifBlank { "—" }, labelPaint, sectionPaint)
            drawKeyVal(canvas, 315f, y, "Department", employee.department.ifBlank { "—" }, labelPaint, sectionPaint)
            y += 18f
            drawKeyVal(canvas, margin, y, "Designation", employee.designation.ifBlank { "—" }, labelPaint, sectionPaint)
            drawKeyVal(canvas, 315f, y, "Pay Date", payslip.payDate.ifBlank { payslip.generatedAt.take(10) }, labelPaint, sectionPaint)
            y += 18f
            drawKeyVal(canvas, margin, y, "Status", payslip.status, labelPaint, sectionPaint)
            drawKeyVal(
                canvas,
                315f,
                y,
                "Days (Work / Paid / LOP)",
                "${formatNum(payslip.workingDays)} / ${formatNum(payslip.paidDays ?: payslip.workingDays)} / ${formatNum(payslip.lopDays)}",
                labelPaint,
                sectionPaint
            )
            if (!payslip.paymentMode.isNullOrBlank() || !payslip.transactionId.isNullOrBlank()) {
                y += 18f
                drawKeyVal(canvas, margin, y, "Payment Mode", payslip.paymentMode ?: "—", labelPaint, sectionPaint)
                drawKeyVal(canvas, 315f, y, "Transaction Ref", payslip.transactionId ?: "—", labelPaint, sectionPaint)
            }

            y += 22f
            canvas.drawLine(margin, y, pageWidth - margin, y, linePaint)
            y += 22f

            // Earnings
            canvas.drawText("EARNINGS (INR)", margin, y, sectionPaint)
            y += 16f
            y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Basic Salary", payslip.basicSalary, labelPaint, valuePaint)
            y = drawAmountRow(canvas, margin, pageWidth - margin, y, "House Rent Allowance (HRA)", payslip.hra, labelPaint, valuePaint)
            y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Other Allowances", payslip.otherAllowances, labelPaint, valuePaint)
            payslip.additions.forEach { add ->
                y = drawAmountRow(canvas, margin, pageWidth - margin, y, add.label, add.amount, labelPaint, valuePaint)
            }
            y += 4f
            canvas.drawLine(margin, y, pageWidth - margin, y, linePaint)
            y += 16f
            y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Gross Salary", payslip.grossSalary, sectionPaint, valuePaint)

            y += 18f
            // Deductions
            canvas.drawText("DEDUCTIONS (INR)", margin, y, sectionPaint)
            y += 16f
            if (payslip.employeePf > 0) y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Employee PF", payslip.employeePf, labelPaint, valuePaint)
            if (payslip.tds > 0) y = drawAmountRow(canvas, margin, pageWidth - margin, y, "TDS", payslip.tds, labelPaint, valuePaint)
            if (payslip.pt > 0) y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Professional Tax (PT)", payslip.pt, labelPaint, valuePaint)
            if (payslip.lopDeduction > 0) y = drawAmountRow(canvas, margin, pageWidth - margin, y, "LOP Deduction", payslip.lopDeduction, labelPaint, valuePaint)
            if (payslip.advanceDeduction > 0) y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Advance Deduction", payslip.advanceDeduction, labelPaint, valuePaint)
            payslip.customDeductions.forEach { ded ->
                y = drawAmountRow(canvas, margin, pageWidth - margin, y, ded.label, ded.amount, labelPaint, valuePaint)
            }
            y += 4f
            canvas.drawLine(margin, y, pageWidth - margin, y, linePaint)
            y += 16f
            y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Total Deductions", payslip.totalDeductions, sectionPaint, valuePaint)

            if (payslip.employerPf > 0) {
                y += 6f
                y = drawAmountRow(canvas, margin, pageWidth - margin, y, "Employer PF Contribution (Info)", payslip.employerPf, subPaint, valuePaint)
            }

            // Net Salary Banner
            y += 18f
            canvas.drawRect(margin, y - 16f, pageWidth - margin, y + 20f, accentBarPaint)
            val netLabelPaint = Paint(sectionPaint).apply {
                color = Color.parseColor("#FFDA35")
                textSize = 13f
            }
            val netValPaint = Paint(valuePaint).apply {
                color = Color.WHITE
                textSize = 14f
            }
            canvas.drawText("NET PAYABLE SALARY", margin + 12f, y + 7f, netLabelPaint)
            canvas.drawText(formatInr(payslip.netSalary), pageWidth - margin - 12f, y + 7f, netValPaint)

            // Stored Stamp & Signature (only if provided by server snapshot)
            val sigTop = (y + 42f).coerceAtMost(pageHeight - 135f)
            val stampDecoded = DataUriHelper.decodeSafeDataUri(payslip.entityStampDataUrl, DataUriHelper.ALLOWED_IMAGE_MIMES)
            if (stampDecoded != null) {
                val bmp = BitmapFactory.decodeByteArray(stampDecoded.bytes, 0, stampDecoded.bytes.size)
                if (bmp != null) {
                    canvas.drawBitmap(bmp, null, Rect(margin.toInt(), sigTop.toInt(), (margin + 72).toInt(), (sigTop + 72).toInt()), null)
                    bmp.recycle()
                }
            }
            val sigDecoded = DataUriHelper.decodeSafeDataUri(payslip.entitySignatureDataUrl, DataUriHelper.ALLOWED_IMAGE_MIMES)
            if (sigDecoded != null) {
                val bmp = BitmapFactory.decodeByteArray(sigDecoded.bytes, 0, sigDecoded.bytes.size)
                if (bmp != null) {
                    val left = (pageWidth - margin - 130).toInt()
                    canvas.drawBitmap(bmp, null, Rect(left, sigTop.toInt(), left + 120, (sigTop + 44).toInt()), null)
                    bmp.recycle()
                }
            }
            if (!payslip.entitySignatoryName.isNullOrBlank()) {
                val rightAlign = Paint(subPaint).apply { textAlign = Paint.Align.RIGHT }
                canvas.drawText(payslip.entitySignatoryName, pageWidth - margin, sigTop + 60f, rightAlign)
                if (!payslip.entitySignatoryDesignation.isNullOrBlank()) {
                    canvas.drawText(payslip.entitySignatoryDesignation, pageWidth - margin, sigTop + 74f, rightAlign)
                }
            }

            canvas.drawText(
                "Rendered locally from verified HRMS payslip record (${payslip.id}).",
                margin,
                pageHeight - 28f,
                subPaint
            )

            doc.finishPage(page)

            val downloadsDir = File(context.cacheDir, "downloads").apply { mkdirs() }
            val safeMonth = payslip.month.replace(Regex("[^a-zA-Z0-9_-]"), "_")
            val outFile = File(downloadsDir, "Payslip_${employee.id}_$safeMonth.pdf")
            FileOutputStream(outFile).use { doc.writeTo(it) }

            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
            Result.success(
                DownloadedFile(
                    uri = uri,
                    fileName = outFile.name,
                    mimeType = "application/pdf",
                    file = outFile
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            doc.close()
        }
    }

    private fun drawKeyVal(canvas: Canvas, x: Float, y: Float, label: String, value: String, lPaint: Paint, vPaint: Paint) {
        canvas.drawText("$label: ", x, y, lPaint)
        val offset = lPaint.measureText("$label: ")
        canvas.drawText(value.take(36), x + offset, y, vPaint)
    }

    private fun drawAmountRow(
        canvas: Canvas,
        left: Float,
        right: Float,
        y: Float,
        label: String,
        amount: Double,
        lPaint: Paint,
        vPaint: Paint
    ): Float {
        canvas.drawText(label, left, y, lPaint)
        canvas.drawText(formatInr(amount), right, y, vPaint)
        return y + 17f
    }

    private fun formatNum(value: Double): String {
        return if (value % 1.0 == 0.0) value.toInt().toString() else String.format(Locale.US, "%.1f", value)
    }
}

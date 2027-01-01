package com.example.ui.navigation

/**
 * Type-safe route keys whose Compose Navigation destination IDs
 * ("android-app://androidx.navigation/<route>".hashCode()) are guaranteed <= 0x00FFFFFF
 * so NavDestination.getDisplayName() never invokes Resources.getResourceName()
 * on synthetic hash IDs (preventing "No package ID found" Logcat errors).
 */
object Routes {
    const val HOME = "app_home"
    const val DIRECTORY = "directory"
    const val FEED = "app_feed"
    const val PROFILE = "profile"

    const val NOTIFICATIONS = "inbox_notifications"
    const val PAYSLIPS = "hr_payslips"
    const val INSURANCE = "workspace_insurance"
    const val DOCUMENTS = "app_documents"
    const val ASSETS = "ss_assets"
    const val BANK_DETAILS = "ss_bank_details"
    const val LEAVE_REQUESTS = "app_leave"
    const val HR_REQUESTS = "workspace_hr_requests"
    const val REIMBURSEMENTS = "ss_reimbursements"

    const val SOCIAL_PROFILE = "people/{employeeId}"
    fun socialProfile(employeeId: String): String = "people/$employeeId"

    const val STORIES = "ss_stories/{initialId}"
    fun stories(initialStoryId: String = "latest"): String = "ss_stories/${initialStoryId.ifBlank { "latest" }}"

    const val REWARDS = "rewards"
    const val SPEAK_UP = "speak_up"
    const val DNA = "dna"
    const val CAREERS = "careers"

    val bottomTabs = listOf(HOME, DIRECTORY, FEED, PROFILE)
}

# API integration
Authoritative contract: [HRMS API guide](../docs/SHREYAS-SQUAD-API.txt),
including the engagement endpoints and section 21 story/notification sync.
The app uses the employee session cookie and the same HTTPS API on Hostinger.
No direct MySQL, admin API, mock employee data, AI provider or external database.
New 12-hour Stories are server-authorized; existing story expiry preserved.
History uses the server's notification-archive, notification-restore and
notification-hide-history actions on the correct employee projection.
Employee posts are gated by server employeeFeedPosting; dashboard official posts
and historical content are retained. Engagement requires the PR #18 backend.
Optional FCM is not configured in this uploaded app. Foreground polling remains.

plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "com.shreyasgroup.squad"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.shreyasgroup.squad"
        minSdk = 29
        targetSdk = 35
        versionCode = 5
        versionName = "3.0-native-test"
    }
    flavorDimensions += "push"
    productFlavors {
        create("standalone") { dimension = "push" }
        create("firebase") {
            dimension = "push"
            // Android Firebase client identifiers only; never put a server private key here.
            val appId = providers.gradleProperty("SQUAD_FIREBASE_APPLICATION_ID").orElse("").get()
            val apiKey = providers.gradleProperty("SQUAD_FIREBASE_API_KEY").orElse("").get()
            val projectId = providers.gradleProperty("SQUAD_FIREBASE_PROJECT_ID").orElse("").get()
            val senderId = providers.gradleProperty("SQUAD_FIREBASE_SENDER_ID").orElse("").get()
            if (appId.isNotBlank()) {
                resValue("string", "google_app_id", appId)
                resValue("string", "google_api_key", apiKey)
                resValue("string", "project_id", projectId)
                resValue("string", "gcm_defaultSenderId", senderId)
            }
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}

dependencies { add("firebaseImplementation", "com.google.firebase:firebase-messaging:24.1.2") }

val prepareSquadWordmark by tasks.registering(Copy::class) {
    from(rootProject.file("../src/assets/logos/shreyas_squad_logo.png"))
    into(project.file("src/main/res/drawable-nodpi"))
    rename { "squad_wordmark.png" }
}
tasks.named("preBuild").configure { dependsOn(prepareSquadWordmark) }

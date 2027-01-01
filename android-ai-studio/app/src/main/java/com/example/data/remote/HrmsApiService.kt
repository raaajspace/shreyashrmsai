package com.example.data.remote

import okhttp3.RequestBody
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Streaming

/**
 * Exact employee-facing HTTP API contract from PR #17 (https://hrms.shreyasops.com).
 * No invented routes; no retired /api/employee/squad-discover; no admin or DB routes.
 */
interface HrmsApiService {

    @POST("api/employee/login")
    suspend fun login(@Body body: RequestBody): Response<ResponseBody>

    @GET("api/employee/session")
    suspend fun getSession(): Response<ResponseBody>

    @POST("api/employee/logout")
    suspend fun logout(): Response<ResponseBody>

    @GET("api/employee/workspace")
    suspend fun getWorkspace(): Response<ResponseBody>

    @POST("api/employee/workspace")
    suspend fun postWorkspace(@Body body: RequestBody): Response<ResponseBody>

    @GET("api/employee/engagement")
    suspend fun getEngagement(): Response<ResponseBody>

    @POST("api/employee/engagement")
    suspend fun postEngagement(@Body body: RequestBody): Response<ResponseBody>

    @GET("api/employee/squad")
    suspend fun getSquad(): Response<ResponseBody>

    @POST("api/employee/squad")
    suspend fun postSquad(@Body body: RequestBody): Response<ResponseBody>

    /**
     * Raw binary upload (NOT multipart/JSON/base64).
     * RequestBody mediaType carries the exact allowed MIME:
     * image/jpeg, image/png, image/webp, video/mp4, or video/webm.
     */
    @POST("api/employee/squad-media")
    suspend fun uploadRawSquadMedia(@Body rawBytesBody: RequestBody): Response<ResponseBody>

    @Streaming
    @GET("api/employee/squad-media/{id}")
    suspend fun getSquadMedia(@Path("id") mediaId: String): Response<ResponseBody>
}

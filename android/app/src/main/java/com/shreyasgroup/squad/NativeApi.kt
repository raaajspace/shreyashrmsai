package com.shreyasgroup.squad

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import org.json.JSONArray
import java.net.URL
import java.net.HttpURLConnection
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import java.io.InputStream
import java.io.ByteArrayOutputStream

internal const val PORTAL_ORIGIN = "https://hrms.shreyasops.com"
internal const val SESSION_COOKIE = "__Host-shreyas_employee_session"
internal fun json(vararg pairs:Pair<String,Any?>)=JSONObject().apply{pairs.forEach{(k,v)->put(k,v?:JSONObject.NULL)}}
internal fun JSONObject.s(key:String)=optString(key,"").let{if(it=="null")"" else it}
internal fun JSONObject.items(key:String):List<JSONObject> = optJSONArray(key)?.let{a->(0 until a.length()).mapNotNull{a.optJSONObject(it)}}?:emptyList()
internal fun JSONObject.obj(key:String)=optJSONObject(key)?:JSONObject()
internal fun InputStream.bounded(limit:Int):ByteArray {
    val out=ByteArrayOutputStream(); val buf=ByteArray(16384)
    while(true){val n=read(buf);if(n<0)break;if(out.size()+n>limit)throw IllegalArgumentException("File or response is too large.");out.write(buf,0,n)}
    return out.toByteArray()
}
internal class ApiError(val status:Int,message:String):Exception(message)

/** Only the opaque employee session is persisted. Never persist passwords or HR data. */
internal class SessionVault(context:Context){
    private val prefs=context.getSharedPreferences("native_squad_session",Context.MODE_PRIVATE)
    private val alias="squad-native-session-v3"
    private fun key():SecretKey{
        val store=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
        val old=store.getKey(alias,null)
        if(old is SecretKey)return old
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{
            init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true).build())
        }.generateKey()
    }
    fun load():String = runCatching{
        val raw=Base64.decode(prefs.getString("session","")?:"",Base64.NO_WRAP)
        require(raw.size>12)
        val cipher=Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,raw.copyOfRange(0,12)))
        String(cipher.doFinal(raw.copyOfRange(12,raw.size)),Charsets.UTF_8).takeIf{Regex("^[a-f0-9]{64}$").matches(it)}?:""
    }.getOrElse{clear();""}
    fun save(token:String){
        require(Regex("^[a-f0-9]{64}$").matches(token))
        try{val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());prefs.edit().putString("session",Base64.encodeToString(cipher.iv+cipher.doFinal(token.toByteArray(Charsets.UTF_8)),Base64.NO_WRAP)).apply()}catch(_:Exception){clear()}
    }
    fun clear(){prefs.edit().clear().apply()}
}
internal class NativeApi(context:Context){
    private val vault=SessionVault(context)
    @Volatile private var token=vault.load()
    fun hasSession()=token.isNotBlank()
    fun clear(){token="";vault.clear()}
    private fun connection(path:String,method:String,contentType:String?=null):HttpURLConnection{
        require(path.startsWith("/api/employee/")&&!path.startsWith("//")&&!path.contains("\\"))
        val url=URL(PORTAL_ORIGIN+path)
        require(url.protocol=="https"&&url.host=="hrms.shreyasops.com"&&(url.port==-1||url.port==443)&&url.userInfo==null)
        return (url.openConnection() as HttpURLConnection).apply{
            instanceFollowRedirects=false;connectTimeout=15000;readTimeout=30000;useCaches=false;requestMethod=method
            setRequestProperty("Accept","application/json");setRequestProperty("X-Requested-With","ShreyasHRMS")
            setRequestProperty("Origin",PORTAL_ORIGIN);setRequestProperty("User-Agent","ShreyasSquad/3.0-native")
            if(token.isNotEmpty())setRequestProperty("Cookie","$SESSION_COOKIE=$token")
            if(contentType!=null){doOutput=true;setRequestProperty("Content-Type",contentType)}
        }
    }
    private fun request(path:String,method:String,body:ByteArray?=null,mime:String?=null,limit:Int=64*1024*1024):ByteArray{
        val conn=connection(path,method,mime)
        try{
            if(body!=null){conn.setFixedLengthStreamingMode(body.size);conn.outputStream.use{it.write(body)}}
            val status=conn.responseCode
            if(status !in 200..299){
                if(status==401 && path!="/api/employee/squad-media" && !path.startsWith("/api/employee/squad-media/"))clear()
                val error=runCatching{JSONObject(String(conn.errorStream?.use{it.bounded(8192)}?:byteArrayOf(),Charsets.UTF_8)).s("error")}.getOrDefault("")
                throw ApiError(status,error.ifBlank{if(status==401)"Sign in again." else "Server request failed ($status)."})
            }
            if(path=="/api/employee/login"){val values=conn.headerFields.entries.filter{it.key?.equals("Set-Cookie",true)==true}.flatMap{it.value};val t=values.map{it.substringBefore(';')}.firstOrNull{it.startsWith("$SESSION_COOKIE=")}?.substringAfter('=')?:"";if(!Regex("^[a-f0-9]{64}$").matches(t))throw ApiError(502,"Server did not issue an employee session.");token=t;vault.save(t)}
            return conn.inputStream.use{it.bounded(limit)}
        }finally{conn.disconnect()}
    }
    fun get(path:String):JSONObject=JSONObject(String(request(path,"GET"),Charsets.UTF_8))
    fun post(path:String,data:JSONObject):JSONObject=JSONObject(String(request(path,"POST",data.toString().toByteArray(Charsets.UTF_8),"application/json"),Charsets.UTF_8))
    fun login(username:String,password:String)=post("/api/employee/login",json("username" to username,"password" to password))
    fun session()=get("/api/employee/session")
    fun workspace()=get("/api/employee/workspace")
    fun squad()=get("/api/employee/squad")
    fun workspaceAction(data:JSONObject)=post("/api/employee/workspace",data)
    fun squadAction(data:JSONObject)=post("/api/employee/squad",data)
    fun upload(bytes:ByteArray,mime:String):JSONObject{require(bytes.size<=15_000_000);return JSONObject(String(request("/api/employee/squad-media","POST",bytes,mime,100000),Charsets.UTF_8))}
    fun discover(category:String,area:String)=get("/api/employee/squad-discover?category="+java.net.URLEncoder.encode(category,"UTF-8")+"&area="+java.net.URLEncoder.encode(area,"UTF-8"))
    fun media(id:String):ByteArray{require(Regex("^[a-fA-F0-9-]{36}$").matches(id));return request("/api/employee/squad-media/$id","GET",limit=15_000_000)}
    fun logout(){try{post("/api/employee/logout",JSONObject())}finally{clear()}}
}

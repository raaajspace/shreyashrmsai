package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.ui.navigation.Routes
import com.example.ui.state.MainViewModel
import com.example.ui.state.ShreyasUiState
import com.example.ui.theme.*
import com.example.util.DataUriHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

private fun JSONObject.rows(key: String): List<JSONObject> = optJSONArray(key)?.let { a ->
    (0 until a.length()).mapNotNull { a.optJSONObject(it) }
} ?: emptyList()
private fun payload(action: String, id: String) = JSONObject().put("action", action).put("id", id)

@Composable
private fun EngagementCard(title: String, content: @Composable ColumnScope.() -> Unit) {
    Surface(color = SquadSurface, shape = RoundedCornerShape(22.dp), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
            Text(title, style = MaterialTheme.typography.titleLarge, color = SquadWhite)
            content()
        }
    }
}

@Composable
private fun EvidenceList(row: JSONObject, vm: MainViewModel) {
    row.rows("evidence").forEach { f -> TextButton(onClick = { vm.openEngagementFile(f) }) { Text(f.optString("name","Evidence")) } }
}

@Composable
private fun EngagementForm(kind: String, data: JSONObject, busy: Boolean, vm: MainViewModel, close: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val id = remember { UUID.randomUUID().toString() }
    val fields = remember { mutableStateMapOf<String,String>() }
    var choice by remember { mutableStateOf("") }
    var anonymous by remember { mutableStateOf(false) }
    var files by remember { mutableStateOf(emptyList<JSONObject>()) }
    var error by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    val mime = arrayOf("image/jpeg","image/png","image/webp","application/pdf")
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        scope.launch {
            loading = true
            val result = withContext(Dispatchers.IO) {
                runCatching {
                    uris.take(3).map { uri ->
                        val type = ctx.contentResolver.getType(uri) ?: kotlin.error("Unknown file type")
                        require(type in mime) { "Use JPG, PNG, WebP or PDF." }
                        val bytes = ctx.contentResolver.openInputStream(uri)?.use { input ->
                            val out = java.io.ByteArrayOutputStream()
                            val buf = ByteArray(8192)
                            while (true) { val n=input.read(buf); if(n<0)break; require(out.size()+n<=2_000_000){"2 MB limit per file"};out.write(buf,0,n) }
                            out.toByteArray()
                        } ?: kotlin.error("Unable to read file")
                        val encoded = DataUriHelper.encodeBytesToDataUri(type,bytes)
                        require(DataUriHelper.decodeSafeDataUri(encoded,mime.toSet())!=null){"Invalid file"}
                        JSONObject().put("name","Evidence."+when(type){"application/pdf"->"pdf";"image/jpeg"->"jpg";"image/png"->"png";else->"webp"}).put("mime",type).put("dataUrl",encoded)
                    }
                }
            }
            result.onSuccess { files=it;error="" }.onFailure{ error=it.message?:"Unable to read evidence" }
            loading=false
        }
    }
    val names = when(kind) {
        "event-submit" -> listOf("eventName" to "Event name (if unlisted)", "eventDate" to "Date YYYY-MM-DD","location" to "Location","role" to "Your role","description" to "Contribution")
        "idea-submit" -> listOf("title" to "Idea title","description" to "Proposal")
        "incident-submit" -> listOf("incidentDate" to "Date YYYY-MM-DD","incidentTime" to "Time (optional)","location" to "Location","involved" to "People involved","witnesses" to "Witnesses","description" to "Describe the concern")
        else -> listOf("text" to "Private reply")
    }
    val choices = when(kind) {
        "event-submit" -> listOf("" to "Unlisted event") + data.rows("availableEvents").map{it.optString("id") to it.optString("title")}
        "idea-submit" -> listOf("Event concept","Marketing","Creative","Cost saving","Business opportunity","Process improvement","Technology / AI","Other").map{it to it}
        "incident-submit" -> listOf("Workplace misconduct","Gossiping & rumours","Sexual harassment / PoSH","Bullying & discrimination","Policy violations","Fraud & unethical practices","Other incidents").map{it to it}
        else -> emptyList()
    }
    var expanded by remember { mutableStateOf(false) }
    EngagementCard(if(kind=="event-submit")"Record participation" else if(kind=="idea-submit")"Suggest an idea" else if(kind=="incident-submit")"Report a concern" else "Reply") {
        if(choices.isNotEmpty()) {
            Box {
                OutlinedButton(onClick={expanded=true}){Text(choices.find{it.first==choice}?.second ?: "Select category")}
                DropdownMenu(expanded=expanded,onDismissRequest={expanded=false}){choices.forEach{(v,l)->DropdownMenuItem(text={Text(l)},onClick={choice=v;expanded=false})}}
            }
        }
        if(kind=="incident-submit") {
            Row { Checkbox(checked=anonymous,onCheckedChange={anonymous=it},enabled=data.optBoolean("anonymousConfigured"));Text("Anonymous (if configured)") }
            Text("Avoid identifying details in anonymous reports. Authorized server operators may have privileged access.",color=SquadTextSecondary)
        }
        names.forEach { (key,label)->
            if(key!="eventName"||choice.isBlank()) OutlinedTextField(
                value=fields[key].orEmpty(),onValueChange={fields[key]=it},label={Text(label)},modifier=Modifier.fillMaxWidth()
            )
        }
        OutlinedButton(onClick={picker.launch(mime)},enabled=!busy&&!loading){Text(if(loading)"Reading…" else "Attach evidence (${files.size}/3)")}
        if(files.isNotEmpty()) TextButton(onClick={files=emptyList()}){Text("Remove attachments")}
        if(error.isNotBlank())Text(error,color=SquadError)
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick=close){Text("Cancel")}
            Button(enabled=!busy&&!loading,onClick={
                val body=payload(kind,id)
                names.forEach{(k,_)->body.put(k,fields[k].orEmpty())}
                if(kind=="event-submit") {
                    body.put("eventId",choice)
                    if(choice.isNotBlank()){
                        val event=data.rows("availableEvents").firstOrNull{it.optString("id")==choice}
                        body.put("eventName",event?.optString("title").orEmpty())
                        body.put("eventDate",event?.optString("date")?.take(10).orEmpty())
                    }
                    if(files.isEmpty()){error="Attach proof of participation.";return@Button}
                } else {
                    if(choice.isBlank()){error="Select a category.";return@Button}
                    body.put("category",choice)
                }
                if(kind=="incident-submit")body.put("anonymous",anonymous)
                body.put("evidence",JSONArray(files))
                vm.engagementAction(body){close()}
            }){Text("Submit")}
        }
    }
}

@Composable
fun EngagementScreen(route: String, state: ShreyasUiState, vm: MainViewModel, onBack: () -> Unit) {
    val data=state.engagement
    val ctx=LocalContext.current
    var form by remember(route){mutableStateOf("")}
    var sub by remember(route){mutableStateOf("Balance")}
    var confirm by remember { mutableStateOf<JSONObject?>(null) }
    var redemptionId by remember { mutableStateOf(UUID.randomUUID().toString()) }
    val busy=state.isSubmittingAction
    LaunchedEffect(route){vm.refreshEngagement()}
    LaunchedEffect(route,state.focusedTargetId,data){
        val target=state.focusedTargetId
        if(route==Routes.REWARDS&&target!=null&&data!=null){
            if((data.rows("events")+data.rows("verification")).any{it.optString("id")==target})sub="Events"
            else if(data.rows("ideas").any{it.optString("id")==target})sub="Ideas"
            else if(data.rows("redemptions").any{it.optString("id")==target})sub="Store"
        }
    }
    val title=when(route){Routes.REWARDS->"Squad Rewards";Routes.SPEAK_UP->"Speak Up";Routes.DNA->"Shreyas DNA";else->"Careers"}
    LazyColumn(Modifier.fillMaxSize().background(SquadCharcoal).statusBarsPadding().navigationBarsPadding().padding(horizontal=18.dp),verticalArrangement=Arrangement.spacedBy(14.dp),contentPadding=PaddingValues(bottom=24.dp)){
        item { Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){ TextButton(onClick=onBack){Text("Back")};TextButton(onClick=vm::refreshEngagement){Text("Refresh")} };Text(title,style=MaterialTheme.typography.headlineLarge,color=SquadWhite) }
        if(data==null){item{Text(state.engagementError?:"Loading…",color=SquadTextSecondary)};return@LazyColumn}
        if(state.engagementError!=null)item{Text(state.engagementError,color=SquadError)}
        when(route){
            Routes.REWARDS->{
                item{EngagementCard("Your balance"){Text("${data.optInt("points")} pts",style=MaterialTheme.typography.displayMedium,color=SquadGold)}}
                item{ Row(horizontalArrangement=Arrangement.spacedBy(4.dp)){listOf("Balance","Events","Ideas","Store").forEach{v->FilterChip(selected=sub==v,onClick={sub=v;form=""},label={Text(v)})}} }
                if(sub=="Balance")items(data.rows("ledger"),key={it.optString("id")}){r->EngagementCard(r.optString("reason")){Text("${r.optInt("points")} points · ${r.optString("createdAt").take(10)}")}}
                if(sub=="Events"||sub=="Ideas"){
                    item{ Button(enabled=!busy,onClick={form=if(sub=="Events")"event-submit" else "idea-submit"}){Text(if(sub=="Events")"Add event participation" else "Suggest an idea")} }
                    if(form.isNotBlank())item{EngagementForm(form,data,busy,vm){form=""}}
                    items(data.rows(if(sub=="Events")"events" else "ideas")){r->EngagementCard(r.optString("eventName",r.optString("title"))){Text(r.optString("status"));Text(r.optString("description"));Text(r.optString("reviewRemarks"));EvidenceList(r,vm)}}
                    if(sub=="Events")items(data.rows("verification")){r->
                        var remarks by remember(r.optString("id")){mutableStateOf("")}
                        EngagementCard("Verify · "+r.optString("eventName")){Text(r.optString("name")+" · "+r.optString("description"));EvidenceList(r,vm);OutlinedTextField(remarks,{remarks=it},label={Text("Remarks")})
                            Row { listOf("Verified","Not verified").forEach{v->TextButton(enabled=!busy,onClick={vm.engagementAction(payload("event-verify",r.optString("id")).put("decision",v).put("remarks",remarks))}){Text(v)}} }
                        }
                    }
                }
                if(sub=="Store"){
                    items(data.rows("rewards")){r->EngagementCard(r.optString("title")){Text(r.optString("description"));Text("${r.optInt("points")} points · ${r.optInt("stock")} available");Button(enabled=!busy&&r.optInt("stock")>0&&data.optInt("points")>=r.optInt("points"),onClick={confirm=r;redemptionId=UUID.randomUUID().toString()}){Text("Redeem")}}}
                    items(data.rows("redemptions")){r->EngagementCard(r.optString("title")){Text(r.optString("status")+" · "+r.optString("reviewRemarks"))}}
                }
            }
            Routes.DNA->{items(data.rows("policies").sortedByDescending{it.optString("id")==state.focusedTargetId}){r->EngagementCard(r.optString("title")){Text("Version ${r.optInt("version")}");Text(r.optString("content"));Button(enabled=!busy&&!r.optBoolean("acknowledged"),onClick={vm.engagementAction(payload("policy-ack",r.optString("id")).put("version",r.optInt("version")))}){Text(if(r.optBoolean("acknowledged"))"Acknowledged" else "I have read and acknowledge")}}}}
            Routes.CAREERS->{items(data.rows("jobs").sortedByDescending{it.optString("id")==state.focusedTargetId}){r->EngagementCard(r.optString("title")){Text(r.optString("company")+" · "+r.optString("location"));Text(r.optString("description"));Text(r.optString("experience"));Button(enabled=!busy,onClick={vm.engagementAction(payload("job-share",r.optString("id"))){response->
                    val link=response.optString("link")
                    val uri=Uri.parse("https://hrms.shreyasops.com"+link)
                    if(link.startsWith("/jobs/")&&uri.host=="hrms.shreyasops.com")ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,uri.toString()),"Share referral link"))
                }}){Text("Share job / Refer a Talent")}}}
                item{Text("My referrals",style=MaterialTheme.typography.titleLarge)}
                items(data.rows("referrals")){r->EngagementCard(r.optString("jobTitle")){Text(r.optString("status"));Text(r.optString("createdAt").take(10))}}
            }
            Routes.SPEAK_UP->{
                item{Button(enabled=!busy,onClick={form="incident-submit"}){Text("New confidential report")}}
                if(form.isNotBlank())item{EngagementForm(form,data,busy,vm){form=""}}
                items(data.rows("cases").sortedByDescending{it.optString("id")==state.focusedTargetId}){r->
                    var reply by remember(r.optString("id")){mutableStateOf("")}
                    EngagementCard(r.optString("category")){Text(r.optString("status"));Text(if(r.optBoolean("anonymous"))"Anonymous" else "Identified");Text(r.optString("description"));Text(r.optString("reviewRemarks"));EvidenceList(r,vm)
                        r.rows("replies").forEach{m->Text(m.optString("from")+" · "+m.optString("text"));EvidenceList(m,vm)}
                        if(r.optString("status") !in listOf("Closed","Substantiated","Not Substantiated")){
                            OutlinedTextField(reply,{reply=it},label={Text("Private case reply")},modifier=Modifier.fillMaxWidth())
                            Button(enabled=!busy&&reply.isNotBlank(),onClick={vm.engagementAction(payload("incident-reply",r.optString("id")).put("text",reply).put("evidence",JSONArray())){reply=""}}){Text("Send private reply")}
                        }
                    }
                }
            }
        }
    }
    confirm?.let{r->AlertDialog(onDismissRequest={confirm=null},title={Text("Redeem "+r.optString("title")+"?")},text={Text("Spend ${r.optInt("points")} points.")},confirmButton={Button(enabled=!busy,onClick={vm.engagementAction(payload("redeem",redemptionId).put("itemId",r.optString("id"))){confirm=null}}){Text("Confirm")}},dismissButton={TextButton(onClick={confirm=null}){Text("Cancel")}})}
}

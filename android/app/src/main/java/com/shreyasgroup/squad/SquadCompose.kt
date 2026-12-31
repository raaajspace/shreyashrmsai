package com.shreyasgroup.squad

import android.graphics.Bitmap
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

private val Ink=Color(0xff101010)
private val Panel=Color(0xff242426)
private val Gold=Color(0xffffd21f)
private val Muted=Color(0xffb0b0b5)
private typealias Loader=(String,String)->Bitmap?
@Composable private fun Photo(raw:String,initial:String,media:String="",load:Loader,modifier:Modifier=Modifier,scale:ContentScale=ContentScale.Crop){
    val image by produceState<Bitmap?>(null,raw,media){value=withContext(Dispatchers.IO){load(raw,media)}}
    Box(modifier.background(Panel),contentAlignment=Alignment.Center){val b=image;if(b!=null)Image(b.asImageBitmap(),initial,Modifier.fillMaxSize(),contentScale=scale)else Text(initial.take(2).uppercase(),color=Gold,fontSize=32.sp,fontWeight=FontWeight.Bold)}
}
@Composable private fun Pill(label:String,selected:Boolean=false,onClick:()->Unit){Surface(onClick=onClick,shape=RoundedCornerShape(28.dp),color=if(selected)Gold else Panel,contentColor=if(selected)Ink else Color.White){Text(label,Modifier.padding(horizontal=15.dp,vertical=12.dp),fontSize=14.sp,fontWeight=FontWeight.Medium)}}
@Composable internal fun SquadComposeFrame(tab:String,unread:Int,go:(String)->Unit,menu:()->Unit,content:@Composable ()->Unit){
    val haptic=LocalHapticFeedback.current
    MaterialTheme(colorScheme=darkColorScheme(primary=Gold,background=Ink,surface=Panel,onSurface=Color.White,onPrimary=Ink)){
        Column(Modifier.fillMaxSize().background(Ink).windowInsetsPadding(WindowInsets.safeDrawing)){
            Row(Modifier.fillMaxWidth().padding(horizontal=16.dp,vertical=8.dp),verticalAlignment=Alignment.CenterVertically){
                Image(painterResource(R.drawable.squad_wordmark),"Home",Modifier.width(84.dp).height(43.dp).clickable{go("Home")},contentScale=ContentScale.Fit)
                Spacer(Modifier.weight(1f))
                Box {Pill("🔔",tab=="Notifications"){haptic.performHapticFeedback(HapticFeedbackType.LongPress);go("Notifications")};if(unread>0)Surface(Modifier.align(Alignment.TopEnd),shape=RoundedCornerShape(20.dp),color=Gold,contentColor=Ink){Text(if(unread>99)"99+" else "$unread",Modifier.padding(horizontal=5.dp,vertical=2.dp),fontSize=10.sp)}}
                Spacer(Modifier.width(8.dp));Pill("☰"){menu()}
            }
            Box(Modifier.weight(1f).fillMaxWidth()){content()}
            Row(Modifier.fillMaxWidth().padding(10.dp).clip(RoundedCornerShape(32.dp)).background(Panel).padding(5.dp),horizontalArrangement=Arrangement.SpaceEvenly){
                listOf("Home" to "⌂","Directory" to "◉","Connect" to "▣","Feed" to "▤","Life" to "◇").forEach{(name,icon)->Column(Modifier.weight(1f).clip(RoundedCornerShape(25.dp)).background(if(tab==name)Gold else Panel).clickable{haptic.performHapticFeedback(HapticFeedbackType.LongPress);go(name)}.padding(vertical=8.dp),horizontalAlignment=Alignment.CenterHorizontally){Text(icon,fontSize=20.sp,color=if(tab==name)Ink else Color.White);Text(name,fontSize=10.sp,color=if(tab==name)Ink else Muted)}}
            }
        }
    }
}
@Composable private fun Heading(t:String){Text(t,fontSize=32.sp,fontWeight=FontWeight.Bold,modifier=Modifier.padding(vertical=10.dp))}
@Composable internal fun ComposeHome(e:JSONObject,s:JSONObject,target:String,changePhoto:()->Unit,go:(String)->Unit,load:Loader,external:(String)->Unit){
    val anns=s.items("announcements").filter{it.s("kind")!="popup"||it.s("id")==target}
    val lazy=rememberLazyListState()
    LaunchedEffect(target,anns.size){val i=anns.indexOfFirst{it.s("id")==target};if(i>=0)lazy.scrollToItem(i+2)}
    BoxWithConstraints(Modifier.fillMaxSize()){val heroHeight=maxHeight*.88f
        LazyColumn(state=lazy,modifier=Modifier.fillMaxSize(),verticalArrangement=Arrangement.spacedBy(12.dp)){
            item {Box(Modifier.fillMaxWidth().height(heroHeight)){
                Photo(e.s("dpDataUrl"),e.s("firstName"),load=load,modifier=Modifier.fillMaxSize())
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Transparent,Color.Transparent,Ink.copy(alpha=.6f),Ink))))
                Box(Modifier.align(Alignment.TopEnd).padding(14.dp)){Pill("Photo"){changePhoto()}}
                Column(Modifier.align(Alignment.BottomCenter).padding(20.dp),horizontalAlignment=Alignment.CenterHorizontally){Text("Hola, "+e.s("firstName")+"!",fontSize=43.sp,lineHeight=45.sp,fontWeight=FontWeight.ExtraBold);Text(listOf(e.s("designation"),e.s("department")).filter{it.isNotBlank()}.joinToString(" · "),color=Muted)}
            }}
            item{Column(Modifier.padding(horizontal=16.dp)){Heading("What’s happening");if(anns.isEmpty())Text("No new announcements.",color=Muted)}}
            items(anns,key={it.s("id")}){a->Column(Modifier.padding(horizontal=16.dp).fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Panel).padding(16.dp)){if(a.s("image").isNotBlank())Photo(a.s("image"),"SS",load=load,modifier=Modifier.fillMaxWidth().height(180.dp).clip(RoundedCornerShape(18.dp)));Text(a.s("title"),fontSize=22.sp,fontWeight=FontWeight.Bold);Text(a.s("text"),color=Muted);if(a.s("link").isNotBlank())Pill("Open"){external(a.s("link"))}}}
            item{val celebrations=s.items("people").filter{it.optBoolean("birthday")||it.optBoolean("anniversary")};if(celebrations.isNotEmpty())Column(Modifier.padding(horizontal=16.dp)){Heading("Celebrations");LazyRow(horizontalArrangement=Arrangement.spacedBy(12.dp)){items(celebrations,key={it.s("id")}){p->Column(Modifier.width(140.dp).clickable{go("Directory")}){Photo(p.s("photo"),p.s("name"),load=load,modifier=Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(22.dp)));Text(p.s("name"),fontWeight=FontWeight.Bold);Text(if(p.optBoolean("birthday"))"Birthday today" else "Work anniversary",fontSize=12.sp,color=Gold)}}}}}
            item{Column(Modifier.padding(16.dp)){Heading("Explore Squad");listOf("Directory","Connect","Feed","Life").forEach{t->Box(Modifier.fillMaxWidth().padding(vertical=4.dp)){Pill(t){go(t)}}}}}
        }
    }
}
@Composable internal fun ComposeNotifications(all:List<JSONObject>,settings:JSONObject,open:(JSONObject)->Unit,read:(JSONObject)->Unit,load:Loader,external:(String)->Unit){
    var history by remember{mutableStateOf(false)};var index by remember{mutableIntStateOf(0)};var day by remember{mutableStateOf("")}
    val queue=all.filter{(history||!it.optBoolean("read"))&&(day.isBlank()||it.s("createdAt").take(10)==day)}
    val i=index.coerceIn(0,(queue.size-1).coerceAtLeast(0));val n=queue.getOrNull(i)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        Heading("Notifications");Text("${all.count{!it.optBoolean("read")}} unread",color=Muted)
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){Pill("Unread",!history){history=false;index=0};Pill("History",history){history=true;index=0}}
        LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){item{Pill("All dates",day==""){day="";index=0}};items(all.map{it.s("createdAt").take(10)}.filter{it.isNotBlank()}.distinct()){d->Pill(d,day==d){day=d;index=0}}}
        if(n==null)Text("You’re all caught up.",Modifier.padding(20.dp),color=Muted)else{
            Box(Modifier.fillMaxWidth().padding(top=16.dp)){
                if(queue.size>2)Box(Modifier.padding(horizontal=32.dp).fillMaxWidth().height(120.dp).clip(RoundedCornerShape(30.dp)).background(Color(0xff62666b)))
                if(queue.size>1)Box(Modifier.padding(top=20.dp,start=16.dp,end=16.dp).fillMaxWidth().height(120.dp).clip(RoundedCornerShape(30.dp)).background(Color(0xffa3a7ad)))
                AnimatedContent(targetState=n,contentKey={it.s("id")},transitionSpec={fadeIn() togetherWith fadeOut()},label="notification",modifier=Modifier.padding(top=42.dp)){a->
                    var delta=0f
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(32.dp)).background(Color(0xfff2f5fa)).pointerInput(a.s("id")){detectHorizontalDragGestures(onDragStart={delta=0f},onDragEnd={if(delta< -70)index=(i+1)%queue.size else if(delta>70)index=(i-1).coerceAtLeast(0)}){_,amount->delta+=amount}}.padding(20.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
                        Text(a.s("createdAt").replace("T"," ").take(16),Modifier.clip(RoundedCornerShape(20.dp)).background(Color(0xffd8e5f8)).padding(10.dp),color=Ink,fontSize=13.sp)
                        Column(Modifier.fillMaxWidth().clickable{open(a)}){Text(a.s("title"),fontSize=27.sp,fontWeight=FontWeight.Bold,color=Ink);Spacer(Modifier.height(12.dp));if(a.s("image").isNotBlank())Photo(a.s("image"),"SS",load=load,modifier=Modifier.fillMaxWidth().height(170.dp).clip(RoundedCornerShape(18.dp)),scale=ContentScale.Fit);Text(a.s("text"),color=Ink,fontSize=16.sp)}
                        Spacer(Modifier.height(32.dp));Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){Button(onClick={index=(i+1)%queue.size},colors=ButtonDefaults.buttonColors(containerColor=Color(0xfff6b6b1),contentColor=Ink)){Text("×")};Button(onClick={open(a)},modifier=Modifier.weight(1f),colors=ButtonDefaults.buttonColors(containerColor=Color(0xffb9cff5),contentColor=Ink)){Text("Open")};Button(onClick={read(a)},enabled=!a.optBoolean("read"),colors=ButtonDefaults.buttonColors(containerColor=Color(0xffc3e5ab),contentColor=Ink)){Text("✓")}}
                    }
                }
            }
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){Pill("‹"){index=(i-1).coerceAtLeast(0)};Text("${i+1} / ${queue.size} · ${queue.size-i-1} left",color=Muted);Pill("›"){index=(i+1)%queue.size}}
        }
        if(settings.s("version").isNotBlank()){Text("App update · "+settings.s("version"),fontWeight=FontWeight.Bold);Text(settings.s("notes"));if(settings.s("url").isNotBlank())Pill("Download update"){external(settings.s("url"))}}
    }
}
@Composable private fun PostMedia(p:JSONObject,load:Loader,video:(JSONObject)->Unit){
    if(p.s("image").isNotBlank())Photo(p.s("image"),"SS",load=load,modifier=Modifier.fillMaxWidth().heightIn(min=240.dp,max=420.dp).aspectRatio(1f).clip(RoundedCornerShape(28.dp)),scale=ContentScale.Fit)
    if(p.items("media").isNotEmpty())LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){items(p.items("media"),key={it.s("id")}){m->if(m.s("mime").startsWith("image/"))Photo("","SS",m.s("id"),load,Modifier.width(300.dp).height(320.dp).clip(RoundedCornerShape(26.dp)),ContentScale.Fit)else Box(Modifier.width(280.dp).height(250.dp).clip(RoundedCornerShape(26.dp)).background(Panel),contentAlignment=Alignment.Center){Pill("▶ Play video"){video(m)}}}}
}
@Composable internal fun ComposeFeed(s:JSONObject,id:String,target:String,create:(Boolean)->Unit,person:(String)->JSONObject,load:Loader,act:(JSONObject)->Unit,more:(JSONObject)->Unit,video:(JSONObject)->Unit,editProfile:(JSONObject)->Unit,message:(String)->Unit){
    var filter by remember{mutableStateOf("All")};var search by remember{mutableStateOf("")};var author by remember{mutableStateOf("")};var story by remember{mutableStateOf("")}
    val following=s.optJSONArray("following");val stories=s.items("posts").filter{it.optBoolean("story")||(!it.optBoolean("official")&&it.s("expires").isNotBlank())}
    val posts=s.items("posts").filter{p->!stories.contains(p)&&(p.s("id")==target||((author.isBlank()||p.s("authorId")==author)&&(search.isBlank()||(p.s("text")+" "+person(p.s("authorId")).s("name")).contains(search,true))&&when(filter){"Saved"->p.optBoolean("saved");"Following"->following?.toString()?.contains("\""+p.s("authorId")+"\"")==true;"Videos"->p.items("media").any{it.s("mime").startsWith("video/")};else->true}))}
    val state=rememberLazyListState()
    LaunchedEffect(target,stories.size){if(stories.any{it.s("id")==target})story=target}
    LaunchedEffect(target,posts.size){val i=posts.indexOfFirst{it.s("id")==target};if(i>=0)state.scrollToItem(i+2)}
    LazyColumn(state=state,modifier=Modifier.fillMaxSize(),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
        item{Row(verticalAlignment=Alignment.CenterVertically){Heading("Feed");Spacer(Modifier.weight(1f));Pill("+ Create",true){create(false)}};LazyRow(horizontalArrangement=Arrangement.spacedBy(12.dp)){item{Pill("+ Story"){create(true)}};items(stories,key={it.s("id")}){a->Column(Modifier.width(72.dp).clickable{story=a.s("id")},horizontalAlignment=Alignment.CenterHorizontally){val u=person(a.s("authorId"));Photo(u.s("photo"),u.s("name"),load=load,modifier=Modifier.size(66.dp).clip(RoundedCornerShape(23.dp)).border(2.dp,Gold,RoundedCornerShape(23.dp)));Text(u.s("name").substringBefore(" "),fontSize=12.sp,maxLines=1)}}}}
        item{OutlinedTextField(search,{search=it},label={Text("Search posts or #hashtags")},modifier=Modifier.fillMaxWidth(),singleLine=true);LazyRow(horizontalArrangement=Arrangement.spacedBy(6.dp)){items(listOf("All","Following","Saved","Videos")){f->Pill(f,filter==f){filter=f;author=""}}};Pill("My profile"){author=id;filter="All"}
            if(author.isNotBlank()){val u=person(author);val social=u.obj("social");Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Panel)){
                Photo(social.s("cover"),u.s("name"),load=load,modifier=Modifier.fillMaxWidth().height(150.dp))
                Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){Photo(u.s("photo"),u.s("name"),load=load,modifier=Modifier.size(80.dp).clip(RoundedCornerShape(24.dp)));Text(u.s("name"),fontSize=25.sp,fontWeight=FontWeight.Bold);Text(u.s("designation")+" · "+u.s("department"),color=Muted);Text(social.s("bio"));Text(social.optInt("followers").toString()+" followers · "+social.optInt("following")+" following",color=Muted);LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){item{if(author==id)Pill("Edit profile"){editProfile(u)}else Pill("Message"){message(author)}};item{Pill("Back to Feed"){author=""}}}}
            }}}
        items(posts,key={it.s("id")}){p->Column(verticalArrangement=Arrangement.spacedBy(9.dp)){
            val u=person(p.s("authorId"));Row(verticalAlignment=Alignment.CenterVertically){Photo(u.s("photo"),u.s("name"),load=load,modifier=Modifier.size(46.dp).clip(RoundedCornerShape(15.dp)));Column(Modifier.weight(1f).padding(horizontal=8.dp).clickable{author=p.s("authorId")}){Text(u.s("name"),fontWeight=FontWeight.Bold);Text(p.s("createdAt").take(10),color=Muted,fontSize=12.sp)};if(p.s("authorId")!=id&&!p.optBoolean("official"))Pill(if(following?.toString()?.contains("\""+p.s("authorId")+"\"")==true)"Following" else "Follow"){act(json("action" to "follow","id" to p.s("authorId")))}}
            Text(p.s("text"));PostMedia(p,load,video)
            if(p.s("repostOf").isNotBlank()){val original=p.obj("repost");Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Panel).padding(12.dp)){if(original.length()==0)Text("Original post unavailable")else{Text("Reposted from "+person(original.s("authorId")).s("name"),color=Muted);Text(original.s("text"));PostMedia(original,load,video)}}}
            p.items("poll").forEach{v->Pill(v.s("option")+" · "+v.optInt("count")+" votes",p.s("myVote")==v.s("option")){act(json("action" to "feed-vote","id" to p.s("id"),"option" to v.s("option")))}}
            p.optJSONArray("tags")?.let{tags->if(tags.length()>0)Text("With "+(0 until tags.length()).joinToString(", "){person(tags.optString(it)).s("name")},color=Muted)}

            LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){item{Pill((if(p.optBoolean("liked"))"♥ " else "♡ ")+p.optInt("likes")){act(json("action" to "like","id" to p.s("id")))}};item{Pill("Comments "+p.items("comments").size){more(p)}};item{Pill(if(p.optBoolean("saved"))"Saved" else "Save"){act(json("action" to "save","id" to p.s("id")))}};item{Pill("More"){more(p)}};items(listOf("❤️","👍","🎉","🔥","👏")){emoji->Pill(emoji,p.s("myReaction")==emoji){act(json("action" to "reaction","id" to p.s("id"),"emoji" to emoji))}}}
            p.items("comments").forEach{c->var reply by remember(c.s("id")){mutableStateOf(false)};Text(person(c.s("authorId")).s("name")+": "+c.s("text"),fontSize=13.sp,color=Muted);TextButton(onClick={reply=!reply}){Text("Reply")};if(reply){var message by remember{mutableStateOf("")};OutlinedTextField(message,{message=it},label={Text("Reply")});Pill("Send reply"){if(message.isNotBlank()){act(json("action" to "comment","id" to p.s("id"),"text" to message,"replyTo" to c.s("id")));reply=false}}}};HorizontalDivider(color=Panel)
        }}
        if(posts.isEmpty())item{Text("No posts to show.",color=Muted)}
    }
    val current=stories.firstOrNull{it.s("id")==story}
    if(current!=null)androidx.compose.ui.window.Dialog(onDismissRequest={story=""},properties=androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth=false)){Column(Modifier.fillMaxSize().background(Ink).padding(18.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(12.dp)){Row{Text(person(current.s("authorId")).s("name"),Modifier.weight(1f),fontWeight=FontWeight.Bold);Pill("Close"){story=""}};PostMedia(current,load,video);Text(current.s("text"));Pill("Next"){story=stories.getOrNull(stories.indexOf(current)+1)?.s("id")?:""}}}
}

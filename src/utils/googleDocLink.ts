export function isGoogleDocLink(value:string) {
 try {const u=new URL(value.trim()); return u.protocol==='https:'&&u.hostname==='docs.google.com'&&!u.username&&!u.password&&/^\/document\/(?:u\/\d+\/)?d\/[A-Za-z0-9_-]+(?:\/|$)/.test(u.pathname);} catch{return false;}
}

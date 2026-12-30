export function completedYearsAt(joiningDate:string,now=new Date()):number{
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(joiningDate||'');if(!match)return 0;
  const [,y,m,d]=match.map(Number);const date=new Date(y,m-1,d);if(date.getFullYear()!==y||date.getMonth()!==m-1||date.getDate()!==d||date>now)return 0;
  const anniversary=new Date(now.getFullYear(),m-1,d);
  return Math.max(0,now.getFullYear()-y-(now<anniversary?1:0));
}
export function anniversaryHashtag(years:number){const words=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty'];return '#'+(words[years]||years)+(years===1?'Year':'Years')+'WithShreyasSquad';}

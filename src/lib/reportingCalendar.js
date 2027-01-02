// Restaurant reporting dates are calendar labels in Dar es Salaam, not device-local instants.
export const WEEK_START=6; // Saturday; payroll convention retained
export const WEEK_LABEL="Jumamosi–Ijumaa / Sat–Fri";
export const WEEK_DAYS=[6,0,1,2,3,4,5];
export const shiftDay=(day,delta)=>{const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);};
export const weekday=day=>new Date(day+"T12:00:00Z").getUTCDay();
export const daysSinceWeekStart=dow=>(dow-WEEK_START+7)%7;
export const weekStart=day=>shiftDay(day,-daysSinceWeekStart(weekday(day)));
export const weekToDate=day=>({start:weekStart(day),end:day});
export const previousWeekToDate=day=>({start:shiftDay(weekStart(day),-7),end:shiftDay(day,-7)});
export const monthToDate=day=>({start:day.slice(0,7)+"-01",end:day});
export const businessDate=(instant=new Date())=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Dar_es_Salaam",year:"numeric",month:"2-digit",day:"2-digit"}).format(instant);

// Inclusive calendar windows; rolling periods deliberately include today,
// consistent with the existing 7-day Reports and 30-day Analytics options.
export const rollingDays=(day,days)=>({start:shiftDay(day,1-days),end:day});
export const previousCalendarMonth=day=>{
  const end=shiftDay(day.slice(0,7)+"-01",-1);
  return {start:end.slice(0,7)+"-01",end};
};
export function reviewPeriod(day,mode){
  if(mode==="today")return {start:day,end:day,label:"Leo / Today"};
  if(mode==="yesterday"){const y=shiftDay(day,-1);return {start:y,end:y,label:"Jana / Yesterday"};}
  if(mode==="week")return {...weekToDate(day),label:"Wiki Hii / This week · "+WEEK_LABEL};
  if(mode==="last7")return {...rollingDays(day,7),label:"Siku 7 / Last 7 days"};
  if(mode==="month")return {...monthToDate(day),label:"Mwezi Huu / This month"};
  if(mode==="previousMonth")return {...previousCalendarMonth(day),label:"Mwezi Uliopita / Last month"};
  if(mode==="last30"||mode==="30days")return {...rollingDays(day,30),label:"Siku 30 / Last 30 days"};
  return null;
}
export function reviewComparison(day,mode){
  if(mode==="today"||mode==="yesterday"){
    const d=shiftDay(day,mode==="today"?-1:-2);
    return {start:d,end:d,label:mode==="today"?"Jana / Yesterday":"Juzi / Day before"};
  }
  if(mode==="week")return {...previousWeekToDate(day),label:"Wiki iliyopita hadi siku sawa / Prior week to same weekday"};
  if(mode==="last7"||mode==="last30"||mode==="30days"){
    const days=mode==="last7"?7:30;
    return {...rollingDays(shiftDay(day,-days),days),label:"Siku "+days+" zilizotangulia / Preceding "+days+" days"};
  }
  if(mode==="month"){
    const {start,end}=previousCalendarMonth(day);
    return {start,end:start.slice(0,7)+"-"+String(Math.min(Number(day.slice(8)),Number(end.slice(8)))).padStart(2,"0"),label:"Mwezi uliopita hadi siku sawa / Prior month to same day"};
  }
  if(mode==="previousMonth")return {...previousCalendarMonth(previousCalendarMonth(day).start),label:"Mwezi kabla ya uliopita / Preceding calendar month (length may differ)"};
  return null;
}
export function chartDays(start,end,limit=31){
  if(start>end)return [];
  const earliest=shiftDay(end,1-limit),first=start>earliest?start:earliest;
  const out=[];
  for(let d=first;d<=end;d=shiftDay(d,1))out.push(d);
  return out;
}
export const currentGoalKey=period=>({today:"daily",week:"weekly",month:"monthly"})[period]??null;

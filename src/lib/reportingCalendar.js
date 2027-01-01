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

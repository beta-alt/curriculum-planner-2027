(() => {
let courses=window.COURSE_DB_SEED.records;
const schools=window.OFFLINE_DATA.schools,groupOrder=["국어","수학","영어","사회(역사/도덕 포함)","과학","체육","예술","기술·가정/정보","정보","제2외국어/한문","제2외국어","교양"],activityNames=["자율·자치활동","동아리활동","진로활동"];
const mergePalette=["#fff4d8","#fde2e4","#fad2e1","#e2ece9","#bee1e6","#dfe7fd","#cddafd","#e4c1f9","#f1c0e8","#cfbaf0","#b9fbc0","#98f5e1","#8eecf5","#90dbf4","#a3c4f3","#ffcfd2","#f1f7b5","#d8f3dc","#e9ecef","#ffd6a5"];
let groups=[];
const $=id=>document.getElementById(id),uid=()=>Date.now()+"-"+Math.random().toString(36).slice(2),esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const seed=[["국어","공통국어1",[3,"","","","",""]],["국어","공통국어2",["",3,"","","",""]],["수학","공통수학1",[4,"","","","",""]],["수학","공통수학2",["",4,"","","",""]]].map((x,i)=>({id:"s"+i,section:"학교지정",group:x[0],courseName:x[1],credits:x[2],creditTracks:1,note:""}));
const planTabs=[{id:"entrants",label:"2027학년도 입학생 편제표"},{id:"three-grades",label:"2027학년도 3개학년 편성표"}],planStorageKey=id=>`curriculum-offline-v1-${id}`;
let activePlan=planTabs.some(tab=>tab.id===localStorage.getItem("curriculum-active-plan"))?localStorage.getItem("curriculum-active-plan"):"entrants";
const createPlanState=(id=activePlan)=>({schoolId:55,template:"entrant-focus",targetCredits:192,rows:seed.map((row,i)=>({...row,id:`${id}-s${i}`,credits:[...row.credits]})),activities:activityNames.map((name,i)=>({id:"activity-"+i,name,credits:Array(6).fill("")})),activityTracks:1,merges:[],fieldMerges:[],selected:[],columnWidths:[],customTracks:null,selectionMode:false});
let state=createPlanState();
const tableFontKey="curriculum-table-font-pt";
const tableFontMin=6,tableFontMax=24;
let tableFontSize=Number(localStorage.getItem(tableFontKey));
if(!Number.isInteger(tableFontSize)||tableFontSize<tableFontMin||tableFontSize>tableFontMax)tableFontSize=9;
function updateTableFontSize(delta=0){
  tableFontSize=Math.min(tableFontMax,Math.max(tableFontMin,tableFontSize+delta));
  document.querySelector(".workspace").style.setProperty("--planner-table-font",`${tableFontSize}pt`);
  $("table-font-size").textContent=`${tableFontSize}pt`;
  $("table-font-down").disabled=tableFontSize===tableFontMin;
  $("table-font-up").disabled=tableFontSize===tableFontMax;
  if(delta)try{localStorage.setItem(tableFontKey,String(tableFontSize))}catch(error){}
}
let insertAfterId=null;
const undoStack=[];
function storedPlan(id){try{const raw=localStorage.getItem(planStorageKey(id))||(id==="entrants"?localStorage.getItem("curriculum-offline-v1"):null),saved=JSON.parse(raw);return saved?.rows?saved:null}catch(e){return null}}
function planStateFor(id){return id===activePlan?state:(storedPlan(id)||createPlanState(id))}
function allPlansSnapshot(){save();return Object.fromEntries(planTabs.map(tab=>[tab.id,{...planStateFor(tab.id),selected:[],selectionMode:false}]))}
{const saved=storedPlan(activePlan);if(saved)state={...state,...saved,selected:[],selectionMode:false}}
const school=()=>schools.find(s=>s.id===Number(state.schoolId))||schools[0],schoolTracks=()=>school().tracks.length?school().tracks:["일반"],tracks=()=>state.customTracks?.length?state.customTracks:schoolTracks();
function templateForSchool(s){const kind=s.type==="특목고"?"special":s.type==="일반고"?"general":"focus";return"entrant-"+kind}
function toast(msg){const el=$("toast");el.textContent=msg;el.style.display="block";setTimeout(()=>el.style.display="none",1800)}
function snapshot(){return JSON.stringify({...state,selected:[]})}
function remember(){const value=snapshot();if(undoStack.at(-1)!==value)undoStack.push(value);if(undoStack.length>100)undoStack.shift()}
function undo(){if(!undoStack.length)return toast("되돌릴 작업이 없습니다");state={...state,...JSON.parse(undoStack.pop()),selected:[]};insertAfterId=null;$("school").value=state.schoolId;$("template").value=state.template;setup();render();toast("이전 작업으로 되돌렸습니다")}
function migrate(count){
  if(state.rows.every(r=>r.credits?.length===count*6)&&state.activities?.every(a=>a.credits?.length===count*6)){state.activityTracks=count;return}
  const oldActivity=state.activityTracks||Math.max(1,Math.floor((state.activities?.[0]?.credits?.length||6)/6));
  state.rows=state.rows.map(r=>{const old=r.creditTracks||oldActivity||1;if(old===count&&r.credits.length===count*6)return r;const next=Array(count*6).fill("");for(let g=0;g<3;g++)for(let t=0;t<Math.min(old,count);t++)for(let s=0;s<2;s++)next[g*count*2+t*2+s]=r.credits[g*old*2+t*2+s]??"";return{...r,credits:next,creditTracks:count}});
  state.activities=activityNames.map((name,i)=>{const source=state.activities?.[i]?.credits||[],next=Array(count*6).fill("");for(let g=0;g<3;g++)for(let t=0;t<Math.min(oldActivity,count);t++)for(let s=0;s<2;s++)next[g*count*2+t*2+s]=source[g*oldActivity*2+t*2+s]??"";return{id:"activity-"+i,name,credits:next}});
  if(oldActivity!==count){
    const remapColumn=column=>{const grade=Math.floor(column/(oldActivity*2)),within=column%(oldActivity*2),track=Math.floor(within/2),semester=within%2;return grade<3&&track<count?grade*count*2+track*2+semester:null};
    state.merges=(state.merges||[]).map(item=>({...item,column:remapColumn(item.column)})).filter(item=>item.column!==null);
    state.creditHighlights=(state.creditHighlights||[]).map(item=>({...item,column:remapColumn(item.column)})).filter(item=>item.column!==null);
    state.selected=(state.selected||[]).map(item=>item.field?item:{...item,column:remapColumn(item.column)}).filter(item=>item.field||item.column!==null);
  }
  state.activityTracks=count;
}
function save(){const value=JSON.stringify({...state,selected:[]});localStorage.setItem(planStorageKey(activePlan),value);if(activePlan==="entrants")localStorage.setItem("curriculum-offline-v1",value);localStorage.setItem("curriculum-active-plan",activePlan);$("save-state").textContent=new Date().toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"})+" 자동 저장"}
function renderPlanTabs(){document.body.dataset.plan=activePlan;$("plan-tabs").innerHTML=planTabs.map(tab=>`<button type="button" class="plan-tab ${tab.id===activePlan?'active':''}" data-plan-tab="${tab.id}" aria-selected="${tab.id===activePlan}">${tab.label}</button>`).join("");if(activePlan==="entrants")$("plan-tabs").insertAdjacentHTML("beforeend",'<button type="button" id="copy-to-three-grades-btn">3개학년 편성표로 복사</button>');const heading=document.querySelector(".workspace .title h2");if(heading)heading.textContent=activePlan==="three-grades"?"학년·과정별 편성표":"학년·과정별 편제표"}
function switchPlan(id,message){if(id===activePlan||!planTabs.some(tab=>tab.id===id))return;save();activePlan=id;localStorage.setItem("curriculum-active-plan",activePlan);state=createPlanState();const saved=storedPlan(activePlan);if(saved)state={...state,...saved,selected:[],selectionMode:false};insertAfterId=null;undoStack.length=0;setup();migrate(tracks().length);renderPlanTabs();render();toast(message||`${planTabs.find(tab=>tab.id===id).label}로 전환했습니다`)}
function copyEntrantsToThreeGrades(){
  if(activePlan!=="entrants")return;
  const destination="three-grades";
  if(storedPlan(destination)&&!window.confirm("기존 3개학년 편성표를 입학생 편제표 내용으로 덮어쓸까요?"))return;

  try{
    save();
    const copy=JSON.stringify({...state,selected:[],selectionMode:false});
    localStorage.setItem(planStorageKey(destination),copy);
  }catch(error){
    toast("복사할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.");
    return;
  }
  switchPlan(destination,"3개학년 편성표에 복사했습니다");
}
const coursesByName=new Map(),courseNamesByGroup=new Map();
let catalogRevision=0;
const courseOf=(name,group)=>{
  const matches=coursesByName.get(String(name??"").trim());
  return matches?.byGroup.get(String(group??"").trim())||matches?.first;
};
const courseGroup=c=>String(c?.group??"").trim();
function refreshCourseIndexes(){
  catalogRevision++;
  const order=["국어","수학","영어","사회(역사/도덕포함)","과학","기술가정/정보","예술","체육","교양"],normalize=g=>g.replace(/[·\s]/g,"");
  const rank=g=>{const index=order.indexOf(normalize(g));return index<0?order.length:index};
  const groupSet=new Set();
  coursesByName.clear();
  courseNamesByGroup.clear();
  for(const course of courses){
    if(String(course.curriculum)!=="2022")continue;
    const group=courseGroup(course),name=String(course.name??"").trim();
    if(course.curriculum==="2022"){
      if(group)groupSet.add(group);
      if(!coursesByName.has(course.name))coursesByName.set(course.name,{first:course,byGroup:new Map()});
      const {byGroup}=coursesByName.get(course.name);
      if(!byGroup.has(group))byGroup.set(group,course);
    }
    if(name){
      if(!courseNamesByGroup.has(group))courseNamesByGroup.set(group,new Set());
      courseNamesByGroup.get(group).add(name);
    }
  }
  groups=[...groupSet].sort((a,b)=>rank(a)-rank(b));
}
function applyCatalog(next,{updateRows=false}={}){
  if(!Array.isArray(next)||!next.some(c=>c.curriculum==="2022"&&c.group))return false;
  courses=next;refreshCourseIndexes();
  if(updateRows)state.rows.forEach(r=>{if(r.group==="한국사"&&/^(한국사1|한국사2)$/.test(r.courseName))r.group="사회(역사/도덕 포함)"});
  return true;
}
let pendingCatalog=null;
function applyPendingCatalog(){
  if(!pendingCatalog||document.activeElement?.matches(".table-wrap input,.table-wrap select,.table-wrap textarea"))return;
  const db=pendingCatalog;pendingCatalog=null;
  applyCatalog(db.records,{updateRows:true});render();
}
function queueCatalog(db){pendingCatalog=db;applyPendingCatalog()}
function catalogStatus(status,db){
  const el=$("course-db-status");if(!el)return;
  const count=db.records.filter(c=>c.curriculum==="2022").length;
  const time=new Date(db.updatedAt).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"});
  el.textContent=status==="loading"?"과목 DB 확인 중…":
    status==="error"?`갱신 실패 · 이전 DB 유지 (${time}) · 30분마다 재확인`:
    `2022 과목 ${count}건 · 마지막 확인 ${time} · 30분마다 자동 갱신`+(status==="uncached"?" · 브라우저 캐시 저장 불가":"")+(pendingCatalog?" · 입력 완료 후 표에 반영":"");
}
const catalogController=window.CurriculumCourseDB.create({seed:window.COURSE_DB_SEED,onUpdate:queueCatalog,onStatus:catalogStatus});
document.addEventListener("focusout",()=>setTimeout(()=>{if(pendingCatalog){applyPendingCatalog();catalogStatus("ready",catalogController.snapshot())}},0));
function syncCourseCatalog(){return catalogController.refresh()}
function creditBounds(c){if(!c||!Number(c.defaultCredits))return null;if(/^(한국사1|한국사2)$/.test(c.name))return[3,3];const base=Number(c.defaultCredits);return[Math.max(0,base-1),c.type==="공통과목"||base===2?base:base+1]}
const isChoiceSection=section=>section==="학생선택"||/^선택군\d+$/.test(section||"");
const unassignedChoiceSection="선택군 선택";
const choiceNumber=section=>Number(String(section||"").match(/^선택군(\d+)$/)?.[1]||0);
const highestChoice=()=>state.rows.reduce((highest,row)=>Math.max(highest,choiceNumber(row.section)),0);
function sectionOptions(current){const limit=Math.max(planReadIndex?.highestChoice??highestChoice(),choiceNumber(current))+1;return`<option ${!current||current===unassignedChoiceSection?"selected":""}>${unassignedChoiceSection}</option>`+
  `<option ${current==="학교지정"?'selected':''}>학교지정</option>`+Array.from({length:limit},(_,i)=>`<option ${current===`선택군${i+1}`?'selected':''}>선택군${i+1}</option>`).join("")}
const fieldKey=(id,field)=>id+":"+field;
let planReadIndex=null;
function withPlanReadIndex(read){
  const previous=planReadIndex,positions=new Map(),fieldMerges=[],creditMerges=[];
  state.rows.forEach((row,index)=>{if(!positions.has(row.id))positions.set(row.id,index)});
  const indexRanges=(ranges,slots,field)=>{
    for(const range of ranges){
      const start=positions.get(range.startId)??-1,end=positions.get(range.endId)??-1;
      for(let row=Math.max(0,start);row<=end;row++){
        slots[row]??=new Map();
        if(!slots[row].has(range[field]))slots[row].set(range[field],range);
      }
    }
  };
  indexRanges(state.fieldMerges||[],fieldMerges,"field");
  indexRanges(state.merges,creditMerges,"column");
  planReadIndex={positions,fieldMerges,creditMerges,highestChoice:highestChoice()};
  try{return read()}finally{planReadIndex=previous}
}
function manualFieldMergeAt(row,field){
  const ri=typeof row==="number"?row:rowIndex(row);
  if(planReadIndex)return planReadIndex.fieldMerges[ri]?.get(field);
  return(state.fieldMerges||[]).find(m=>m.field===field&&ri>=rowIndex(m.startId)&&ri<=rowIndex(m.endId));
}
function fieldSpanAt(row,field){
  const ri=typeof row==="number"?row:rowIndex(row),manual=manualFieldMergeAt(ri,field);
  return manual?{start:rowIndex(manual.startId),end:rowIndex(manual.endId)}:{start:ri,end:ri};
}
function mergeSchoolSections(){
  const rows=state.rows,positions=new Map(rows.map((row,index)=>[row.id,index]));
  const reserved=new Set();
  const merges=(state.fieldMerges||[]).filter(merge=>{
    if(merge.field!=="section")return true;
    const start=positions.get(merge.startId),end=positions.get(merge.endId);
    if(start===undefined||end===undefined||end<start)return false;
    const covered=rows.slice(start,end+1);
    if(covered.every(row=>row.section==="학교지정"))return false;
    covered.forEach(row=>reserved.add(row.id));
    return true;
  });
  const eligible=row=>row?.section==="학교지정"&&!row.schoolSectionSplit&&!reserved.has(row.id);
  for(let start=0;start<rows.length;start++){
    if(!eligible(rows[start]))continue;
    let end=start;
    while(eligible(rows[end+1]))end++;
    if(end>start)merges.push({field:"section",startId:rows[start].id,endId:rows[end].id});
    start=end;
  }
  state.fieldMerges=merges;
}
function mergeMatchingField(row,field){
  if(!row[field]||row.section===unassignedChoiceSection)return;
  const matches=item=>item&&item[field]===row[field]&&
    (field==="group"?item.section===row.section:!item.pendingChoiceSection);
  const canInclude=index=>{
    if(!matches(state.rows[index]))return false;
    const span=fieldSpanAt(index,field);
    return state.rows.slice(span.start,span.end+1).every(matches);
  };
  const current=fieldSpanAt(row.id,field);
  if(!state.rows.slice(current.start,current.end+1).every(matches))return;
  let {start,end}=current;
  while(canInclude(start-1))start=fieldSpanAt(start-1,field).start;
  while(canInclude(end+1))end=fieldSpanAt(end+1,field).end;
  if(start===current.start&&end===current.end)return;
  state.fieldMerges=(state.fieldMerges||[]).filter(merge=>
    merge.field!==field||rowIndex(merge.endId)<start||rowIndex(merge.startId)>end);
  state.fieldMerges.push({field,startId:state.rows[start].id,endId:state.rows[end].id});
}
function renderFieldCell(r,ri,field,content){const span=fieldSpanAt(ri,field);if(span.start!==ri)return"";const selected=state.selected.some(s=>s.rowId===r.id&&s.field===field),choiceTop=isChoiceSection(state.rows[span.start]?.section)&&state.rows[span.start-1]?.section!==state.rows[span.start]?.section,choiceBottom=isChoiceSection(state.rows[span.end]?.section)&&state.rows[span.end+1]?.section!==state.rows[span.end]?.section;return`<td rowspan="${span.end-span.start+1}" class="merge-field ${span.end>span.start?'merged-field':''} ${selected?'selected':''} ${choiceTop?'choice-boundary-top':''} ${choiceBottom?'choice-boundary-bottom':''}" data-row="${r.id}" data-field-cell="${field}">${content}</td>`}
function mergeAt(row,col){
  const ri=typeof row==="number"?row:rowIndex(row);
  if(planReadIndex)return planReadIndex.creditMerges[ri]?.get(col);
  return state.merges.find(m=>m.column===col&&ri>=rowIndex(m.startId)&&ri<=rowIndex(m.endId));
}
function creditNumber(value){if(typeof value==="number")return Number.isFinite(value)?value:0;const text=String(value??"").trim();return/^\d+(?:\.\d+)?$/.test(text)?Number(text):0}
function normalizeCreditInput(value,max=9){const text=String(value??"").trim();if(text==="")return"";if(!/^\d+(?:\.\d+)?$/.test(text))return text;const number=Math.max(0,Math.min(max,Number(text)));return number===0?"":number}
function clearZeroCredits(){const blankZero=v=>v===0||String(v??"").trim()==="0"?"":v??"";state.rows.forEach(r=>r.credits=r.credits.map(blankZero));state.activities.forEach(a=>a.credits=a.credits.map(blankZero));state.merges.forEach(m=>m.totalCredits=blankZero(m.totalCredits))}
function clearLegacyOperationValue(row){
  // Older files may store a calculated value in the same field as a manual entry.
  if(row?.section==="학교지정"&&row.operationOverrideManual!==true)delete row.operationOverride;
}
function changeRowOverride(row,field,value){
  if(value==="")delete row[field];
  else row[field]=field==="operationOverride"?Math.max(0,Number(value)):value;
  if(field==="operationOverride"){
    if(value==="")delete row.operationOverrideManual;
    else row.operationOverrideManual=true;
  }
}
function effectiveCredit(row,col){const ri=typeof row==="number"?row:rowIndex(row),r=state.rows[ri],m=mergeAt(ri,col);if(!m)return creditNumber(r?.credits[col]);return r?.id===m.startId?creditNumber(m.totalCredits??r.credits[col]):0}
function displayCredit(row,col){const ri=typeof row==="number"?row:rowIndex(row),r=state.rows[ri],m=mergeAt(ri,col);if(!m)return r?.credits[col]??"";return r?.id===m.startId?(m.totalCredits??r?.credits[col]??""):""}
function activityColumns(){const cols=Array(tracks().length*6).fill(0);(state.activities||[]).forEach(a=>a.credits.forEach((v,i)=>cols[i]+=creditNumber(v)));return cols}
function totals(){const n=tracks().length,cols=activityColumns();state.rows.forEach((r,ri)=>r.credits.forEach((_,i)=>cols[i]+=effectiveCredit(ri,i)));const byTrack=tracks().map((_,t)=>{let x=0;for(let g=0;g<3;g++)for(let s=0;s<2;s++)x+=cols[g*n*2+t*2+s]||0;return x});return{cols,byTrack,grand:Math.max(0,...byTrack)}}
function renderGroupTotals(){const ts=tracks(),n=ts.length,usedGroups=groups.filter(group=>state.rows.some(r=>r.section==="학교지정"&&r.courseName.trim()&&r.group===group));$("group-totals").innerHTML=ts.map((track,t)=>{let trackTotal=0;const rows=usedGroups.map(group=>{let total=0;state.rows.forEach((r,ri)=>{if(r.section!=="학교지정"||!r.courseName.trim()||r.group!==group)return;for(let grade=0;grade<3;grade++)for(let semester=0;semester<2;semester++)total+=effectiveCredit(ri,grade*n*2+t*2+semester)});trackTotal+=total;return`<li><span>${esc(group)}</span><b>${total}</b></li>`}).join("");return`<article><h4>${esc(track)}</h4><ul>${rows||'<li><span>편제된 학교지정 교과(군) 없음</span><b>0</b></li>'}</ul><footer><span>학교지정 이수학점</span><b>${trackTotal}</b></footer></article>`}).join("")}
function renderChoiceGroupTotals(){const ts=tracks(),n=ts.length,sections=[...new Set(state.rows.filter(r=>isChoiceSection(r.section)).map(r=>r.section))].sort((a,b)=>Number(a.match(/\d+/)?.[0]||0)-Number(b.match(/\d+/)?.[0]||0));if(!sections.length){$("choice-group-totals").innerHTML='<p class="empty-summary">선택군 과목을 추가하면 이곳에 자동으로 표시됩니다.</p>';return}$("choice-group-totals").innerHTML=ts.map((track,t)=>{let trackTotal=0;const rows=sections.map(section=>{let total=0;state.rows.forEach((r,ri)=>{if(r.section!==section)return;for(let grade=0;grade<3;grade++)for(let semester=0;semester<2;semester++)total+=effectiveCredit(ri,grade*n*2+t*2+semester)});trackTotal+=total;return`<li><span>${esc(section)}</span><b>${total}</b></li>`}).join("");return`<article><h4>${esc(track)}</h4><ul>${rows}</ul><footer><span>선택군 이수학점</span><b>${trackTotal}</b></footer></article>`}).join("")}
function widthDefaults(){return[85,110,190,70,65,70,...Array(tracks().length*6).fill(52),110,130,38]}
function autoColumnWidths(){
  const ts=tracks(),creditCount=ts.length*6,canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  ctx.font='12px Arial,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const measure=(values,{min=44,max=320,pad=24}={})=>Math.max(min,Math.min(max,Math.ceil(Math.max(0,...values.map(value=>ctx.measureText(String(value??"")).width))+pad)));
  const operationValue=(r,ri)=>r.operationOverride??Math.max(0,...ts.map((_,t)=>{let value=0;for(let grade=0;grade<3;grade++)for(let semester=0;semester<2;semester++)value+=effectiveCredit(ri,grade*ts.length*2+t*2+semester);return value}));
  const creditWidths=Array.from({length:creditCount},(_,col)=>measure([`${col%2+1}학기`,...state.rows.map((r,ri)=>displayCredit(ri,col)),...state.activities.map(a=>a.credits[col])],{min:52,max:105,pad:20}));
  return[measure(["구분",...state.rows.map(r=>r.section)],{min:72,max:150}),measure(["교과(군)",...state.rows.map(r=>r.group)],{min:96,max:230}),measure(["과목",...state.rows.map(r=>r.courseName)],{min:150,max:360,pad:30}),measure(["유형",...state.rows.map(r=>r.typeOverride??courseOf(r.courseName,r.group)?.type??"")],{min:70,max:180}),measure(["기본학점",...state.rows.map(r=>courseOf(r.courseName,r.group)?.defaultCredits??"")],{min:65,max:100}),measure(["운영학점",...state.rows.map(operationValue)],{min:70,max:110}),...creditWidths,measure(["성적처리",...state.rows.map(r=>r.gradingOverride??courseOf(r.courseName,r.group)?.grading??"")],{min:130,max:340,pad:32}),measure(["비고",...state.rows.map(r=>r.note)],{min:110,max:360,pad:30}),38]
}
function fittedWidths(preferred, available, minimum) {
  const total=preferred.reduce((a,b)=>a+b,0),floor=minimum.reduce((a,b)=>a+b,0);
  if(total<=available)return preferred;
  const ratio=Math.max(0,Math.min(1,(available-floor)/(total-floor||1)));
  return preferred.map((w,i)=>Math.max(minimum[i],minimum[i]+(w-minimum[i])*ratio));
}
let horizontalScrollFrame=0;
function ensureWidths(){
  const defaults=widthDefaults();if(state.columnWidths.length!==defaults.length)state.columnWidths=defaults;
  const wrap=document.querySelector(".table-wrap"),minimum=[64,86,128,52,50,50,...Array(tracks().length*6).fill(36),78,80,32];
  const preferred=state.columnWidths.map((w,i)=>Math.max(minimum[i],Number(w)||defaults[i]));
  const widths=state.fitColumns===false?preferred:fittedWidths(preferred,Math.max(0,wrap.clientWidth-2),minimum);
  const colgroup=$("colgroup"),table=wrap.querySelector("table");
  if(colgroup.children.length!==widths.length||widths.some((width,index)=>Math.abs(parseFloat(colgroup.children[index].style.width)-width)>0.001)){
    colgroup.innerHTML=widths.map((w,i)=>`<col data-col="${i}" style="width:${w}px">`).join("");
  }
  const total=widths.reduce((a,b)=>a+b,0);
  if(Math.abs(parseFloat(table.style.width)-total)>0.001||!table.style.width)table.style.width=total+"px";
  if(!horizontalScrollFrame)horizontalScrollFrame=requestAnimationFrame(()=>{
    horizontalScrollFrame=0;
    syncHorizontalScroll();
  });
}
function syncHorizontalScroll(){const wrap=document.querySelector(".table-wrap"),bar=$("table-scroll-top");if(!bar)return;bar.firstElementChild.style.width=wrap.scrollWidth+"px";bar.scrollLeft=wrap.scrollLeft;}
function courseNamesForGroup(group){
  return courseNamesByGroup.get(String(group??"").trim());
}
function courseMismatch(row){
  const name=String(row.courseName??"").trim();
  return Boolean(name)&&!courseNamesForGroup(row.group)?.has(name);
}
const notePhrases=[
  "1·2학기 교차 이수",
  "기술·가정, 정보, 제2외국어 중 택 1 필수",
  "3년간 국어, 수학, 영어 교과의 이수 학점 총합은 81학점을 초과할 수 없음.",
  "2·3학년에 중복 편성된 동일 과목은 중복 선택 불가",
  "○학년 1·2학기에 중복 편성된 동일 과목은 중복 선택 불가",
  "선택군 내 ○과목 선택",
  "과목 간 위계를 고려하여 선택",
  "무학년제 과목으로 편성·운영"
];
const notePhraseOptions='<option value="">상용 문구 선택</option>'+
  notePhrases.map((phrase,index)=>`<option value="${index}">${esc(phrase)}</option>`).join("");
function addNotePhrase(select){
  if(select.value==="")return;
  const phrase=notePhrases[Number(select.value)],row=state.rows.find(row=>row.id===select.dataset.notePhrase);
  const note=select.closest("td").querySelector("textarea[data-note]");
  select.value="";
  if(!phrase||!row||!note)return;
  if(!note.value.split(/\r?\n/).includes(phrase)){
    remember();
    row.note=[note.value.trimEnd(),phrase].filter(Boolean).join("\n");
    note.value=row.note;
    save();
  }
  note.focus();
}
function wrapTableSelects(container){
  container.querySelectorAll("select[data-field],select[data-course]").forEach(select=>{
    const wrapper=document.createElement("div"),text=document.createElement("span");
    wrapper.className="wrapped-table-select";
    text.className="wrapped-select-text";
    text.setAttribute("aria-hidden","true");
    text.textContent=select.selectedOptions[0]?.textContent||"";
    if(select.classList.contains("course-mismatch"))text.classList.add("course-mismatch");
    select.before(wrapper);
    wrapper.append(text,select);
  });
}

let renderedRowMarkup=[], renderedCatalogRevision=-1;
function updateTableRows(markup){
  const body=$("tbody");
  const orderUnchanged=renderedCatalogRevision===catalogRevision&&body.rows.length===markup.length&&
    state.rows.every((row,index)=>body.rows[index].dataset.insertRow===row.id);
  if(orderUnchanged){
    markup.forEach((html,index)=>{
      if(html===renderedRowMarkup[index])return;
      body.rows[index].outerHTML=html;
      wrapTableSelects(body.rows[index]);
    });
  }else{
    body.innerHTML=markup.join("");
    wrapTableSelects(body);
  }
  renderedRowMarkup=markup;
  renderedCatalogRevision=catalogRevision;
}
function groupOptionsFor(row,all=true){
  const current=String(row.group??"");
  if(!all)return current?`<option value="${esc(current)}">${esc(current)}</option>`:'<option value="">교과군 선택</option>';
  return `<option value="" ${current?'':'selected'}>교과군 선택</option>`+
    (current&&!groups.includes(current)?`<option value="${esc(current)}" selected>${esc(current)}</option>`:"")+
    groups.map(g=>`<option value="${esc(g)}" ${g===current?'selected':''}>${esc(g)}</option>`).join("");
}
function courseOptionsFor(row,all=true){
  const names=courseNamesForGroup(row.group);
  const current=String(row.courseName??"").trim();
  const placeholder=`<option value="" ${current?'':'selected'}>${!row.group?'교과군을 먼저 선택하세요':names?.size?'과목 선택':'해당 교과군 과목 없음'}</option>`;
  const mismatch=current&&!names?.has(current);
  const currentOption=`<option value="${esc(current)}" selected${mismatch?' class="course-mismatch" disabled':''}>${esc(current)}</option>`;
  if(!all)return current?currentOption:placeholder;
  return placeholder+(mismatch?currentOption:"")+
    [...(names||[])].map(name=>`<option value="${esc(name)}" ${name===current?'selected':''}>${esc(name)}</option>`).join("");
}

function prepareCourseSelect(event){
  const select=event.target;
  if(!select.matches('select[data-field="group"],select[data-course]')||select.dataset.optionsReady)return;
  const row=state.rows[rowIndex(select.dataset.course||select.dataset.id)];
  if(!row)return;
  // Expand just the dropdown being opened, before the browser shows its options.
  select.innerHTML=select.dataset.course?courseOptionsFor(row):groupOptionsFor(row);
  select.dataset.optionsReady="true";
}

const resizeHandle=i=>`<i class="resizer" data-resize="${i}" title="드래그하여 열 너비 조정"></i>`;
let renderedTrackHeader="";
function renderHeader(){const ts=tracks(),creditCount=ts.length*6,last=6+creditCount;ensureWidths();const key=JSON.stringify(ts);if(renderedTrackHeader===key)return;renderedTrackHeader=key;$("thead").innerHTML=`<tr><th rowspan="3">구분${resizeHandle(0)}</th><th rowspan="3">교과(군)${resizeHandle(1)}</th><th rowspan="3" class="course">과목${resizeHandle(2)}</th><th rowspan="3">유형${resizeHandle(3)}</th><th rowspan="3">기본학점${resizeHandle(4)}</th><th rowspan="3" class="operation-boundary">운영학점${resizeHandle(5)}</th>${[1,2,3].map((g,gi)=>`<th colspan="${ts.length*2}" class="${gi<2?"grade-boundary":""}">${g}학년</th>`).join("")}<th rowspan="3" class="grading-boundary">성적처리${resizeHandle(last)}</th><th rowspan="3">비고${resizeHandle(last+1)}</th><th rowspan="3">${resizeHandle(last+2)}</th></tr><tr>${[1,2,3].flatMap((g,gi)=>ts.map((t,ti)=>`<th colspan="2" class="${gi<2&&ti===ts.length-1?"grade-boundary":""}">${t}</th>`)).join("")}</tr><tr>${[1,2,3].flatMap((g,gi)=>ts.flatMap((t,ti)=>[0,1].map(si=>{const col=6+gi*ts.length*2+ti*2+si;return`<th class="${gi<2&&ti===ts.length-1&&si===1?"grade-boundary":""}">${si+1}학기${resizeHandle(col)}</th>`}))).join("")}</tr>`}
function cellKey(id,c){return id+":"+c}function rowIndex(id){return planReadIndex?(planReadIndex.positions.get(id)??-1):state.rows.findIndex(r=>r.id===id)}
function renderRows(){const ts=tracks(),n=ts.length;const markup=state.rows.map((r,ri)=>{const c=courseOf(r.courseName,r.group),bounds=creditBounds(c),autoOperation=Math.max(0,...ts.map((_,t)=>{let x=0;for(let g=0;g<3;g++)for(let s=0;s<2;s++)x+=effectiveCredit(ri,g*n*2+t*2+s);return x})),typeValue=r.typeOverride??c?.type??"",operationValue=r.operationOverride??(isChoiceSection(r.section)||r.section===unassignedChoiceSection?"":autoOperation),gradingValue=r.gradingOverride??c?.grading??"",choiceStart=isChoiceSection(r.section)&&state.rows[ri-1]?.section!==r.section,choiceEnd=isChoiceSection(r.section)&&state.rows[ri+1]?.section!==r.section,rowClass=[choiceStart?"choice-block-start":"",choiceEnd?"choice-block-end":""].filter(Boolean).join(" ");const credits=r.credits.map((v,col)=>{const m=mergeAt(ri,col);if(m&&r.id!==m.startId)return"";const span=m?rowIndex(m.endId)-rowIndex(m.startId)+1:1,sel=state.selected.some(s=>s.rowId===r.id&&s.column===col),value=effectiveCredit(ri,col),displayValue=displayCredit(ri,col),highlight=(state.creditHighlights||[]).find(h=>h.rowId===r.id&&h.column===col),color=(m&&/^#[0-9a-f]{6}$/i.test(m.color||"")?m.color:highlight?.color)||"#fff4d8",warning=!m&&value&&bounds&&(value<bounds[0]||value>bounds[1]),edge=col===r.credits.length-1?"operation-boundary":(col+1)%(n*2)===0?"grade-boundary":"";if(m){const key=`${m.startId}:${col}`,options=Array.from({length:m.choiceCount||span},(_,i)=>`<option value="${i+1}" ${(m.pick||1)===i+1?'selected':''}>[택${i+1}]</option>`).join("");if(m.isPrimary===false)return`<td rowspan="${span}" class="credit merged secondary-merge ${edge}" style="background:${color}" data-row="${r.id}" data-col="${col}"></td>`;return`<td rowspan="${span}" class="credit merged ${displayValue!==""?'active':''} ${sel?'selected':''} ${edge}" style="background:${color}" data-row="${r.id}" data-col="${col}"><div class="merged-editor"><select data-merge-pick="${key}" title="선택 과목 수">${options}</select><label><input type="text" inputmode="text" maxlength="12" value="${esc(displayValue??'')}" data-merge-total="${key}" aria-label="선택군 이수학점"></label><details class="merge-palette"><summary style="background:${color}" title="추천 색상 선택"></summary><div class="palette-options">${mergePalette.map(paletteColor=>`<button type="button" style="background:${paletteColor}" data-palette-key="${key}" data-palette-color="${paletteColor}" title="${paletteColor}"></button>`).join("")}</div></details></div><small>${span}과목 선택군</small></td>`}return`<td rowspan="1" style="${highlight?`background:${color}`:""}" class="credit ${highlight?"choice-highlight":""} ${v?'active':''} ${sel?'selected':''} ${warning?'cf-credit-warning':''} ${edge}" data-row="${r.id}" data-col="${col}"><input type="text" inputmode="text" maxlength="12" value="${esc(v??'')}" data-credit="${r.id}:${col}" ${state.selectionMode?'readonly tabindex="-1"':''}></td>`}).join("");const sectionCell=renderFieldCell(r,ri,"section",`<select data-field="section" data-id="${r.id}" ${state.selectionMode?'disabled':''}>${sectionOptions(r.pendingChoiceSection?"":r.section)}</select>`),groupCell=renderFieldCell(r,ri,"group",`<select data-field="group" data-id="${r.id}" ${state.selectionMode?'disabled':''}>${groupOptionsFor(r,false)}</select>`);return`<tr data-insert-row="${r.id}" data-section-divider="${Boolean(state.rows[ri+1]&&(r.section!==state.rows[ri+1].section||r.group!==state.rows[ri+1].group))}" class="${rowClass}">${sectionCell}${groupCell}<td><select class="course ${courseMismatch(r)?'course-mismatch':''}" aria-invalid="${courseMismatch(r)}" title="${courseMismatch(r)?'선택한 교과군과 맞지 않는 과목입니다. 과목명은 보존됩니다.':'과목 선택'}" data-course="${r.id}" aria-label="${esc(r.group)} 과목 선택" ${state.selectionMode?'disabled':''}>${courseOptionsFor(r,false)}</select></td><td class="type-cell"><textarea class="auto-edit" rows="1" data-override="typeOverride" data-id="${r.id}" aria-label="과목 유형" title="자동 입력값을 직접 수정할 수 있습니다">
${esc(typeValue)}</textarea></td><td class="center">${c?.defaultCredits||'—'}</td><td class="operation-credit operation-boundary ${operationValue!==""&&Number(operationValue)===0?'cf-zero':bounds&&Number(operationValue)>bounds[1]?'cf-high':''}"><input class="auto-edit number" type="number" min="0" max="99" value="${operationValue}" data-override="operationOverride" data-id="${r.id}" title="자동 계산값을 직접 수정할 수 있습니다"></td>${credits}<td class="grading-boundary"><textarea class="auto-edit" rows="1" data-override="gradingOverride" data-id="${r.id}" aria-label="성적 처리" title="자동 입력값을 직접 수정할 수 있습니다">
${esc(gradingValue)}</textarea></td><td class="note-cell"><div class="note-editor"><textarea rows="1" data-note="${r.id}" aria-label="비고" placeholder="메모">
${esc(r.note||'')}</textarea><label class="note-phrase-picker"><select data-note-phrase="${r.id}" aria-label="비고 상용 문구 추가" title="비고 상용 문구 추가">${notePhraseOptions}</select></label></div></td><td><button class="delete" data-delete="${r.id}">×</button></td></tr>`});updateTableRows(markup)}
function renderSummary(){const t=totals(),target=Math.max(192,Number(state.targetCredits)||192);state.targetCredits=target;$("target-credits").value=target;$("tfoot").innerHTML=`<tr><td colspan="6">과정별·학기별 이수학점 합계</td>${t.cols.map((x,i)=>`<td class="${(i+1)%(tracks().length*2)===0&&i<t.cols.length-1?"grade-boundary":""}">${x}</td>`).join("")}<td colspan="3">총 이수학점 ${t.grand}</td></tr>`;[...$("tfoot").lastElementChild.children].slice(1,1+t.cols.length).forEach((td,i)=>td.classList.toggle("cf-total-warning",t.cols[i]<28||t.cols[i]>33));$("grand-total").innerHTML=`${t.grand}<small> 학점</small>`;$("progress").style.width=Math.min(100,t.grand/target*100)+"%";$("progress-label").textContent=`${target}학점 대비 ${Math.round(t.grand/target*100)}%`;const empty=state.rows.filter(r=>!r.courseName.trim()).length,names=state.rows.map(r=>r.courseName.trim()).filter(Boolean),dups=[...new Set(names.filter((n,i)=>names.indexOf(n)!==i))];$("checks").innerHTML=`<div class="check ${empty?'warn':''}"><b>${empty?'빈 과목 '+empty+'개':'과목 입력 완료'}</b><span>${empty?'채우거나 삭제하세요':'모든 행에 과목명이 있습니다'}</span></div><div class="check ${dups.length?'warn':''}"><b>${dups.length?'중복 과목 확인':'중복 없음'}</b><span>${dups.join(', ')||'같은 과목이 중복되지 않았습니다'}</span></div>`;$("track-totals").innerHTML=tracks().map((x,i)=>`<div class="track-total"><b>${x}</b><span>${t.byTrack[i]}학점</span></div>`).join("");$("selection-state").textContent=state.selectionMode?(state.selected.length?state.selected.length+"칸 선택됨":"구분·교과(군)·학점 셀을 누르세요"):"선택 모드 꺼짐";$("select-mode-btn").textContent=state.selectionMode?"셀 선택 모드 끄기":"셀 선택 모드 켜기";$("select-mode-btn").classList.toggle("mode-active",state.selectionMode);document.querySelector("table").classList.toggle("selection-mode",state.selectionMode)}
function renderActivitiesFooter(){const rows=state.activities.map((activity,ai)=>`<tr class="activity-row ${ai===0?'activity-start':''}">${ai===0?`<td rowspan="3" colspan="2" class="activity-section">창의적<br>체험활동</td>`:""}<td colspan="4" class="activity-name operation-boundary">${activity.name}</td>${activity.credits.map((v,col)=>`<td class="credit activity-credit ${(col+1)%(tracks().length*2)===0&&col<activity.credits.length-1?"grade-boundary":""}"><input type="text" inputmode="text" maxlength="12" value="${esc(v??'')}" data-activity="${ai}:${col}" aria-label="${activity.name} 학점"></td>`).join("")}<td colspan="3" class="grading-boundary"></td></tr>`).join("");$("tfoot").insertAdjacentHTML("afterbegin",rows)}
function renderActivityTotals(){const ts=tracks(),n=ts.length,cols=activityColumns(),head=ts.map(t=>`<th colspan="2">${esc(t)}</th>`).join(""),semesters=ts.map(()=>"<th>1학기</th><th>2학기</th>").join(""),body=[1,2,3].map((grade,g)=>`<tr><th>${grade}학년</th>${ts.flatMap((_,t)=>[0,1].map(s=>`<td>${cols[g*n*2+t*2+s]||0}</td>`)).join("")}</tr>`).join("");$("activity-totals").innerHTML=`<table><thead><tr><th rowspan="2">학년</th>${head}</tr><tr>${semesters}</tr></thead><tbody>${body}</tbody></table>`}
function render(){clearZeroCredits();state.rows.forEach(r=>{if(r.section==="학생선택")r.section="선택군1";});mergeSchoolSections();withPlanReadIndex(()=>{renderHeader();renderRows();markTableSectionDividers($("tbody"));renderSummary();renderActivitiesFooter();renderActivityTotals();renderGroupTotals();renderChoiceGroupTotals()});save()}
function rememberInsertionRow(event){const row=event.target.closest("tr[data-insert-row]");if(row&&state.rows.some(item=>item.id===row.dataset.insertRow))insertAfterId=row.dataset.insertRow}
function bind(){$("tfoot").addEventListener("change",e=>{const el=e.target;if(!el.dataset.activity)return;remember();const[ai,col]=el.dataset.activity.split(":");state.activities[Number(ai)].credits[Number(col)]=normalizeCreditInput(el.value);render()});["focusin","pointerdown"].forEach(type=>$("tbody").addEventListener(type,event=>{rememberInsertionRow(event);prepareCourseSelect(event)}));$("tbody").addEventListener("change",e=>{const el=e.target;if(el.dataset.notePhrase)return addNotePhrase(el);const r=state.rows.find(x=>x.id===el.dataset.id),editable=r&&el.dataset.field||el.dataset.course||el.dataset.override||el.dataset.activity||el.dataset.note||el.dataset.mergePick||el.dataset.mergeTotal||el.dataset.mergeColor||el.dataset.credit;if(editable){remember();const editedRowId=el.closest?.("tr[data-insert-row]")?.dataset.insertRow;if(editedRowId)renderedRowMarkup[rowIndex(editedRowId)]=undefined}if(r&&el.dataset.field){
if(el.dataset.field==="group"){
  const span=fieldSpanAt(state.rows.indexOf(r),"group");
  state.rows.slice(span.start,span.end+1).forEach(row=>{row.group=el.value});
}
r[el.dataset.field]=el.value;
if(el.dataset.field==="section"){
  if(el.value===unassignedChoiceSection)r.pendingChoiceSection=true;
  else delete r.pendingChoiceSection;
  delete r.schoolSectionSplit;
  if(isChoiceSection(el.value))changeRowOverride(r,"operationOverride","");
  reorderRows(r);
  if(r.section==="학교지정")mergeSchoolSections();
  if(isChoiceSection(r.section))mergeMatchingField(r,"section");
  mergeMatchingField(r,"group");
}else{
  if(!r.pendingChoiceSection&&r.section!==unassignedChoiceSection&&r.group)reorderRows(r,false);
  mergeMatchingField(r,"group");
}
};if(el.dataset.course){const x=state.rows.find(x=>x.id===el.dataset.course);if(el.value&&!courseNamesForGroup(x.group)?.has(el.value)){render();return}x.courseName=el.value;const c=courseOf(el.value,x.group),group=courseGroup(c);if(group)x.group=group;render()}if(el.dataset.override){const x=state.rows.find(x=>x.id===el.dataset.id);changeRowOverride(x,el.dataset.override,el.value);render();return}if(el.dataset.activity){const[ai,col]=el.dataset.activity.split(":");state.activities[Number(ai)].credits[Number(col)]=normalizeCreditInput(el.value);render();return}if(el.dataset.note){state.rows.find(x=>x.id===el.dataset.note).note=el.value;save()}if(el.dataset.mergePick||el.dataset.mergeTotal||el.dataset.mergeColor){const key=el.dataset.mergePick||el.dataset.mergeTotal||el.dataset.mergeColor,[id,col]=key.split(":"),m=state.merges.find(x=>x.startId===id&&x.column===Number(col));if(m){if(el.dataset.mergePick)m.pick=Number(el.value);if(el.dataset.mergeTotal){m.totalCredits=normalizeCreditInput(el.value,99);state.rows.slice(rowIndex(m.startId),rowIndex(m.endId)+1).forEach(clearLegacyOperationValue)}if(el.dataset.mergeColor){m.color=el.value;if(m.choiceGroupId){state.merges.filter(x=>x.choiceGroupId===m.choiceGroupId).forEach(x=>x.color=el.value);(state.creditHighlights||[]).filter(x=>x.choiceGroupId===m.choiceGroupId).forEach(x=>x.color=el.value)}}render()}return}if(el.dataset.credit){const[id,col]=el.dataset.credit.split(":");const changedRow=state.rows.find(x=>x.id===id);changedRow.credits[Number(col)]=normalizeCreditInput(el.value);clearLegacyOperationValue(changedRow);render()}else if(r)render()});$("tbody").addEventListener("click",e=>{const paletteColor=e.target.dataset.paletteColor;if(paletteColor){remember();const[id,col]=e.target.dataset.paletteKey.split(":");const m=state.merges.find(x=>x.startId===id&&x.column===Number(col));if(m){m.color=paletteColor;if(m.choiceGroupId){state.merges.filter(x=>x.choiceGroupId===m.choiceGroupId).forEach(x=>x.color=paletteColor);(state.creditHighlights||[]).filter(x=>x.choiceGroupId===m.choiceGroupId).forEach(x=>x.color=paletteColor)}}render();return}if(e.target.closest(".merge-palette"))return;const del=e.target.dataset.delete;if(del){remember();state.rows=state.rows.filter(r=>r.id!==del);state.merges=state.merges.filter(m=>m.startId!==del&&m.endId!==del);state.creditHighlights=(state.creditHighlights||[]).filter(h=>h.rowId!==del);state.fieldMerges=(state.fieldMerges||[]).filter(m=>m.startId!==del&&m.endId!==del);render();return}const td=e.target.closest("td.credit,td.merge-field");if(td?.classList.contains("credit"))insertAfterId=td.dataset.row;if(!td||(!state.selectionMode&&e.target.closest("input,select,button")))return;if(state.selectionMode)e.preventDefault();const item=td.dataset.fieldCell?{rowId:td.dataset.row,field:td.dataset.fieldCell}:{rowId:td.dataset.row,column:Number(td.dataset.col)},key=td.dataset.fieldCell?fieldKey(item.rowId,item.field):cellKey(item.rowId,item.column),i=state.selected.findIndex(s=>s.field?fieldKey(s.rowId,s.field)===key:cellKey(s.rowId,s.column)===key);if(i>=0)state.selected.splice(i,1);else state.selected.push(item);render()})}
function bindResize(){$("thead").addEventListener("pointerdown",e=>{const handle=e.target.closest(".resizer");if(!handle)return;e.preventDefault();remember();state.columnWidths=[...$("colgroup").children].map(col=>parseFloat(col.style.width));state.fitColumns=false;const col=Number(handle.dataset.resize),startX=e.clientX,startWidth=state.columnWidths[col];handle.classList.add("dragging");const move=ev=>{state.columnWidths[col]=Math.max(36,Math.min(480,startWidth+ev.clientX-startX));const target=$("colgroup").querySelector(`[data-col="${col}"]`);if(target)target.style.width=state.columnWidths[col]+"px";document.querySelector("table").style.width=state.columnWidths.reduce((a,b)=>a+b,0)+"px"};const up=()=>{syncHorizontalScroll();handle.classList.remove("dragging");document.removeEventListener("pointermove",move);document.removeEventListener("pointerup",up);save()};document.addEventListener("pointermove",move);document.addEventListener("pointerup",up)})}
function reorderRows(editedRow,sortSections=true){
  const before=[...state.rows],ids=before.map(row=>row.id);
  const members=range=>{const a=ids.indexOf(range.startId),b=ids.indexOf(range.endId);return a<0||b<a?[]:ids.slice(a,b+1)};
  const ranges=new Map([...(state.merges||[]),...(state.fieldMerges||[])].map(range=>[range,members(range)]));
  let rows=before;
  if(sortSections){
    const choices=before.filter(row=>isChoiceSection(row.section)).sort((a,b)=>Number(a.section.match(/\d+/)?.[0]||1)-Number(b.section.match(/\d+/)?.[0]||1));
    let index=0;
    rows=before.map(row=>isChoiceSection(row.section)?choices[index++]:row);
  }
  if(editedRow?.group&&!editedRow.pendingChoiceSection&&editedRow.section!==unassignedChoiceSection){
    const matches=row=>row?.section===editedRow.section&&row.group===editedRow.group&&!row.pendingChoiceSection;
    const range=manualFieldMergeAt(editedRow.id,"group");
    const block=(ranges.get(range)||[editedRow.id]).map(id=>before[ids.indexOf(id)]);
    const moving=block.every(matches)&&block.every((row,i)=>rows[rows.indexOf(block[0])+i]===row)?block:[editedRow];
    const start=rows.indexOf(moving[0]),end=start+moving.length-1;
    if(editedRow.section==="학교지정"||(!matches(rows[start-1])&&!matches(rows[end+1]))){
      const remaining=rows.filter(row=>!moving.includes(row));
      const target=remaining.findLastIndex(matches);
      if(target>=0&&target!==start-1){
        remaining.splice(target+1,0,...moving);
        rows=remaining;
      }
    }
  }
  if(sortSections&&editedRow?.section==="학교지정"){
    const index=rows.indexOf(editedRow);
    const isSchool=row=>row?.section==="학교지정";
    if(!isSchool(rows[index-1])&&!isSchool(rows[index+1])){
      const remaining=rows.filter(row=>row!==editedRow);
      const target=remaining.findLastIndex(isSchool);
      if(target>=0){
        remaining.splice(target+1,0,editedRow);
        rows=remaining;
      }
    }
  }
  state.rows=rows;
  const positions=new Map(state.rows.map((row,i)=>[row.id,i]));
  const intact=range=>{
    const list=ranges.get(range)||[];
    const indexes=list.map(id=>positions.get(id));
    if(range.field==="section")indexes.sort((a,b)=>a-b);
    const start=indexes[0];
    if(!list.length||!indexes.every((position,i)=>position===start+i))return false;
    const rows=state.rows.slice(start,start+list.length);
    if(!rows.every(row=>row.section===rows[0].section&&(!range.field||row[range.field]===rows[0][range.field])))return false;
    if(range.field==="section"){
      range.startId=rows[0].id;
      range.endId=rows.at(-1).id;
    }
    return true;
  };
  // A moved row must not make an existing merge span unrelated rows.
  const broken=(state.merges||[]).filter(range=>!intact(range));
  const brokenGroups=new Set(broken.map(range=>range.choiceGroupId).filter(Boolean));
  const removed=(state.merges||[]).filter(range=>broken.includes(range)||brokenGroups.has(range.choiceGroupId));
  removed.filter(range=>range.isPrimary!==false).forEach(range=>{
    const row=state.rows.find(row=>row.id===range.startId);
    if(row)row.credits[range.column]=range.totalCredits??row.credits[range.column]??"";
  });
  (state.creditHighlights||[]).filter(item=>brokenGroups.has(item.choiceGroupId)).forEach(item=>{
    const row=state.rows.find(row=>row.id===item.rowId);if(row)row.credits[item.column]=item.originalValue??"";
  });
  state.merges=(state.merges||[]).filter(range=>!removed.includes(range));
  state.creditHighlights=(state.creditHighlights||[]).filter(item=>!brokenGroups.has(item.choiceGroupId));
  state.fieldMerges=(state.fieldMerges||[]).filter(intact);

  state.selected=[];
  if(removed.length)toast("행 이동으로 분리된 병합을 해제하고 학점 값을 보존했습니다");
}

function add(section){
  remember();
  const n=tracks().length,row={id:uid(),section,group:"",courseName:"",credits:Array(n*6).fill(""),creditTracks:n,note:""};
  if(section===unassignedChoiceSection)row.pendingChoiceSection=true;
  let anchor=rowIndex(insertAfterId);
  if(section==="학교지정"&&state.rows[anchor]?.section!==section){
    const lastSchoolRow=state.rows.findLastIndex(item=>item.section===section);
    if(lastSchoolRow>=0)anchor=lastSchoolRow;
  }
  let index=anchor<0?state.rows.length:anchor+1;
  const ranges=[...(state.fieldMerges||[]),...state.merges]
    .map(merge=>({start:rowIndex(merge.startId),end:rowIndex(merge.endId)}))
    .filter(range=>range.start>=0)
    .sort((a,b)=>a.start-b.start);
  for(const {start,end} of ranges){
    if(start<index&&index<=end)index=end+1;
  }
  state.rows.splice(index,0,row);
  if(section==="학교지정")mergeSchoolSections();
  insertAfterId=row.id;
  state.selected=[];
  state.selectionMode=false;
  render();
  const field=section==="학교지정"?"group":"section";
  $("tbody").querySelector(`[data-field="${field}"][data-id="${row.id}"]`)?.focus();
}
function merge(){if(state.selected.length<2)return toast("같은 열의 연속 셀을 2개 이상 선택하세요");const fields=[...new Set(state.selected.map(s=>s.field||`credit:${s.column}`))];if(fields.length!==1)return toast("같은 종류의 세로 셀만 선택하세요");const ids=[...new Set(state.selected.flatMap(s=>{if(!s.field)return[rowIndex(s.rowId)];const span=fieldSpanAt(s.rowId,s.field);return Array.from({length:span.end-span.start+1},(_,i)=>span.start+i)}))].sort((a,b)=>a-b);if(ids.some((x,i)=>i&&x!==ids[i-1]+1))return toast("연속된 행만 병합할 수 있습니다");remember();if(state.selected[0].field){const field=state.selected[0].field,value=state.rows[ids[0]][field],m={field,startId:state.rows[ids[0]].id,endId:state.rows[ids.at(-1)].id};ids.forEach(i=>{state.rows[i][field]=value;if(field==="section")delete state.rows[i].schoolSectionSplit});state.fieldMerges=(state.fieldMerges||[]).filter(x=>x.field!==field||rowIndex(x.endId)<ids[0]||rowIndex(x.startId)>ids.at(-1));state.fieldMerges.push(m);state.selected=[];render();return toast(`${field==="section"?"구분":"교과(군)"} 셀을 병합했습니다`)}const column=state.selected[0].column,totalCredits=ids.reduce((sum,i)=>sum+effectiveCredit(i,column),0),m={column,startId:state.rows[ids[0]].id,endId:state.rows[ids.at(-1)].id,pick:1,totalCredits:totalCredits||"",color:"#fff4d8"};state.merges=state.merges.filter(x=>x.column!==m.column||rowIndex(x.endId)<ids[0]||rowIndex(x.startId)>ids.at(-1));state.merges.push(m);ids.slice(1).forEach(i=>state.rows[i].credits[column]="");state.selected=[];render();toast("선택 학점 셀을 병합했습니다")}
function unmerge(){if(!state.selected.length)return toast("병합된 셀을 선택하세요");remember();let changed=false;const creditKeys=new Set(state.selected.filter(s=>!s.field).map(s=>cellKey(s.rowId,s.column)));state.merges=state.merges.filter(m=>{const a=rowIndex(m.startId),b=rowIndex(m.endId),remove=state.rows.slice(a,b+1).some(r=>creditKeys.has(cellKey(r.id,m.column)));if(remove){state.rows[a].credits[m.column]=m.totalCredits??state.rows[a].credits[m.column]??"";changed=true}return!remove});state.selected.filter(s=>s.field).forEach(s=>{const field=s.field,ri=rowIndex(s.rowId),manual=manualFieldMergeAt(ri,field),span=manual?{start:rowIndex(manual.startId),end:rowIndex(manual.endId)}:fieldSpanAt(ri,field);if(span.end<=span.start)return;if(field==="section"&&state.rows[span.start].section==="학교지정")state.rows.slice(span.start,span.end+1).forEach(row=>{row.schoolSectionSplit=true});if(manual)state.fieldMerges=state.fieldMerges.filter(m=>m!==manual);changed=true});if(!changed){undoStack.pop();return toast("병합된 셀을 선택하세요")}state.selected=[];render();toast("선택한 셀의 병합을 해제했습니다")}
function excelModel(){const ts=tracks(),n=ts.length,fieldMerges=[];["section","group"].forEach((field,col)=>{for(let ri=0;ri<state.rows.length;ri++){const span=fieldSpanAt(ri,field);if(span.start===ri&&span.end>ri){fieldMerges.push({col,start:span.start,end:span.end});ri=span.end}}});const rows=state.rows.map((r,ri)=>{const c=courseOf(r.courseName,r.group),operation=Math.max(0,...ts.map((_,t)=>{let value=0;for(let grade=0;grade<3;grade++)for(let semester=0;semester<2;semester++)value+=effectiveCredit(ri,grade*n*2+t*2+semester);return value}));return{section:r.section,group:r.group,courseName:r.courseName,type:r.typeOverride??c?.type??"",baseCredits:Number(c?.defaultCredits)||"",operationOverrideManual:r.operationOverride!=null&&(r.operationOverrideManual===true||r.section!=="학교지정"),operationCredits:r.operationOverride??(isChoiceSection(r.section)||r.section===unassignedChoiceSection?"":operation),credits:r.credits.map((_,col)=>displayCredit(ri,col)),grading:r.gradingOverride??c?.grading??"",note:r.note||"",choiceStart:isChoiceSection(r.section)&&state.rows[ri-1]?.section!==r.section,choiceEnd:isChoiceSection(r.section)&&state.rows[ri+1]?.section!==r.section}});return{schoolName:school().name,templateName:$("template").selectedOptions[0]?.textContent||state.template,tracks:ts,creditCount:ts.length*6,columnWidths:state.columnWidths,rows,activities:state.activities.map(a=>({name:a.name,credits:a.credits.map(v=>v??"")})),totals:totals().cols,grandTotal:totals().grand,fieldMerges,creditMerges:state.merges.map(m=>({column:m.column,start:rowIndex(m.startId),end:rowIndex(m.endId),pick:Number(m.pick)||1,totalCredits:m.totalCredits??"",color:m.color||"#fff4d8",isPrimary:m.isPrimary!==false,choiceGroupId:m.choiceGroupId||"",choiceCount:m.choiceCount||0})).filter(m=>m.start>=0&&m.end>=m.start),creditHighlights:(state.creditHighlights||[]).map(h=>({row:rowIndex(h.rowId),column:h.column,color:h.color||"#fff4d8",choiceGroupId:h.choiceGroupId||"",originalValue:h.originalValue??""})).filter(h=>h.row>=0)}}
function excelModelFor(planState,planId){const current=state;state=planState;try{mergeSchoolSections();const model=withPlanReadIndex(excelModel),option=[...$("template").options].find(item=>item.value===state.template);model.templateName=option?.textContent||state.template;model.titleText=planId==="three-grades"?`${model.schoolName} 2027 3개학년 편성표`:`${model.schoolName} 2027 교육과정 편제표`;return model}finally{state=current}}
async function exportExcel(){try{const plans=allPlansSnapshot(),models=planTabs.map(tab=>excelModelFor(plans[tab.id],tab.id)),blob=await window.exportCurriculumXlsx(models),name=`${school().name}_2027_교육과정_편제표.xlsx`,a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast("두 편제표를 시트 2개로 저장했습니다")}catch(error){console.error(error);toast("Excel 파일을 만들지 못했습니다")}}
const xlsxColIndex=ref=>{const letters=String(ref||"").match(/^[A-Z]+/)?.[0]||"";return[...letters].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1};
const xlsxRange=ref=>{const[a,b]=String(ref||"").split(":"),parse=value=>{const m=String(value).match(/^([A-Z]+)(\d+)$/);return m?{c:xlsxColIndex(m[1]),r:Number(m[2])-1}:null};return{a:parse(a),b:parse(b||a)}};
async function importCurriculumXlsx(file){
  if(!window.JSZip)throw new Error("Excel 압축 모듈을 불러오지 못했습니다");
  const zip=await JSZip.loadAsync(await file.arrayBuffer()),metadataFile=zip.file("docProps/custom.xml"),parser=new DOMParser(),shared=[];
  let embedded=null;
  if(metadataFile){try{const customDoc=parser.parseFromString(await metadataFile.async("string"),"application/xml"),property=[...customDoc.getElementsByTagName("property")].find(node=>node.getAttribute("name")==="CurriculumState");if(property)embedded=JSON.parse(property.textContent||"")}catch(error){console.warn("편제표 구조 정보를 읽지 못했습니다",error)}}
  const sharedFile=zip.file("xl/sharedStrings.xml");
  if(sharedFile){const doc=parser.parseFromString(await sharedFile.async("string"),"application/xml");[...doc.getElementsByTagName("si")].forEach(si=>shared.push([...si.getElementsByTagName("t")].map(t=>t.textContent||"").join("")))}
  const parseSheet=async(sheetFile,sheetEmbedded)=>{
  if(!sheetFile)throw new Error("편제표 시트를 찾지 못했습니다");
  const sheetXml=parser.parseFromString(await sheetFile.async("string"),"application/xml"),embedded=sheetEmbedded;
  const cells=new Map();
  [...sheetXml.getElementsByTagName("c")].forEach(cell=>{const ref=cell.getAttribute("r"),match=ref?.match(/^([A-Z]+)(\d+)$/);if(!match)return;const key=`${Number(match[2])-1}:${xlsxColIndex(match[1])}`,type=cell.getAttribute("t");let value="";if(type==="inlineStr")value=[...cell.getElementsByTagName("t")].map(t=>t.textContent||"").join("");else{const raw=cell.getElementsByTagName("v")[0]?.textContent??"";value=type==="s"?shared[Number(raw)]??"":raw!==""&&!Number.isNaN(Number(raw))?Number(raw):raw}cells.set(key,value)});
  const mergeRefs=[...sheetXml.getElementsByTagName("mergeCell")].map(node=>xlsxRange(node.getAttribute("ref"))).filter(x=>x.a&&x.b),direct=(r,c)=>cells.get(`${r}:${c}`)??"",merged=(r,c)=>{const area=mergeRefs.find(x=>r>=x.a.r&&r<=x.b.r&&c>=x.a.c&&c<=x.b.c);return area?direct(area.a.r,area.a.c):direct(r,c)};
  const gradingCell=[...cells.entries()].find(([key,value])=>key.startsWith("2:")&&String(value).trim()==="성적처리");
  if(!gradingCell)throw new Error("이 앱에서 저장한 편제표 형식이 아닙니다");
  const gradingCol=Number(gradingCell[0].split(":")[1]),creditStart=6,creditCount=gradingCol-creditStart,trackCount=creditCount/6;
  if(!Number.isInteger(trackCount)||trackCount<1)throw new Error("과정 열 구조를 확인할 수 없습니다");
  const importedTracks=Array.from({length:trackCount},(_,t)=>String(merged(3,creditStart+t*2)||`과정 ${t+1}`).trim()),activityStart=[...cells.entries()].find(([key,value])=>key.endsWith(":0")&&String(value).replace(/\s/g,"")==="창의적체험활동")?.[0].split(":")[0];
  if(activityStart===undefined)throw new Error("창의적 체험활동 행을 찾지 못했습니다");
  const activityRow=Number(activityStart),dataStart=5,importedRows=[];
  const manualOperationRows=Array.isArray(embedded?.manualOperationRows)?new Set(embedded.manualOperationRows):null;
  for(let ri=dataStart;ri<activityRow;ri++){
    const row={id:uid(),section:String(merged(ri,0)||"학교지정"),group:String(merged(ri,1)||"국어"),courseName:String(direct(ri,2)||""),credits:Array.from({length:creditCount},(_,col)=>direct(ri,creditStart+col)),creditTracks:trackCount,note:String(direct(ri,gradingCol+1)||"")};
    const type=direct(ri,3),operation=direct(ri,5),grading=direct(ri,gradingCol);if(type!=="")row.typeOverride=String(type);if(operation!==""&&(!manualOperationRows||manualOperationRows.has(ri-dataStart))){row.operationOverride=operation;if(manualOperationRows)row.operationOverrideManual=true}if(grading!=="")row.gradingOverride=String(grading);importedRows.push(row)
  }
  const importedFieldMerges=[];mergeRefs.forEach(area=>{if((area.a.c===0||area.a.c===1)&&area.a.r>=dataStart&&area.b.r<activityRow&&area.b.r>area.a.r)importedFieldMerges.push({field:area.a.c===0?"section":"group",startId:importedRows[area.a.r-dataStart]?.id,endId:importedRows[area.b.r-dataStart]?.id})});
  const importedMerges=[];mergeRefs.forEach(area=>{if(area.a.c<creditStart||area.a.c>=gradingCol||area.a.r<dataStart||area.b.r>=activityRow||area.b.r<=area.a.r)return;const text=String(direct(area.a.r,area.a.c)||""),match=text.match(/^\[택(\d+)\]\s*([\s\S]*)$/),raw=(match?.[2]??text).trim().replace(/^총\s*/,"").replace(/\s*학점$/,"");importedMerges.push({column:area.a.c-creditStart,startId:importedRows[area.a.r-dataStart]?.id,endId:importedRows[area.b.r-dataStart]?.id,pick:Number(match?.[1])||1,totalCredits:normalizeCreditInput(raw,99),color:"#fff4d8"});for(let ri=area.a.r;ri<=area.b.r;ri++)importedRows[ri-dataStart].credits[area.a.c-creditStart]=""});
  const importedActivities=activityNames.map((name,i)=>({id:"activity-"+i,name,credits:Array.from({length:creditCount},(_,col)=>direct(activityRow+i,creditStart+col))})),title=String(direct(0,0)),schoolName=title.replace(/\s*2027\s*교육과정\s*편제표\s*$/,"").trim(),matchedSchool=schools.find(s=>s.name===schoolName),info=String(direct(1,0)),templateText=info.match(/편제표 유형:\s*(.*?)\s*\|/)?.[1]?.trim(),templateOption=[...$("template").options].find(option=>option.textContent.trim()===templateText),colWidths=[];
  [...sheetXml.getElementsByTagName("col")].forEach(col=>{const min=Number(col.getAttribute("min"))-1,max=Number(col.getAttribute("max"))-1,width=Math.round(Number(col.getAttribute("width")) * 7);for(let c=min;c<=max&&c<gradingCol+2;c++)colWidths[c]=width});
  const restoredMerges=Array.isArray(embedded?.creditMerges)?embedded.creditMerges.map(item=>{const parsed=importedMerges.find(m=>m.column===item.column&&importedRows.findIndex(r=>r.id===m.startId)===item.start&&importedRows.findIndex(r=>r.id===m.endId)===item.end);return{column:item.column,startId:importedRows[item.start]?.id,endId:importedRows[item.end]?.id,pick:parsed?.pick||item.pick||1,totalCredits:item.isPrimary===false?"":(parsed?.totalCredits??item.totalCredits??""),color:item.color||"#fff4d8",choiceGroupId:item.choiceGroupId||"",choiceCount:item.choiceCount||0,isPrimary:item.isPrimary!==false}}).filter(item=>item.startId&&item.endId):importedMerges;
  const restoredHighlights=Array.isArray(embedded?.creditHighlights)?embedded.creditHighlights.map(item=>({rowId:importedRows[item.row]?.id,column:item.column,color:item.color||"#fff4d8",choiceGroupId:item.choiceGroupId||"",originalValue:item.originalValue??""})).filter(item=>item.rowId):[];
  const restoredFieldMerges=Array.isArray(embedded?.fieldMerges)?embedded.fieldMerges.map(item=>({field:item.col===0?"section":"group",startId:importedRows[item.start]?.id,endId:importedRows[item.end]?.id})).filter(item=>item.startId&&item.endId):importedFieldMerges;
  return{schoolId:schools.find(s=>title.startsWith(s.name))?.id??matchedSchool?.id??state.schoolId,template:templateOption?.value??state.template,rows:importedRows,activities:importedActivities,activityTracks:trackCount,merges:restoredMerges,creditHighlights:restoredHighlights,fieldMerges:restoredFieldMerges,selected:[],columnWidths:[...Array.from({length:gradingCol+2},(_,i)=>colWidths[i]||widthDefaults()[i]||70),38],customTracks:importedTracks,selectionMode:false}
  };
  const first=zip.file("xl/worksheets/sheet1.xml"),second=zip.file("xl/worksheets/sheet2.xml");
  if(second)return{version:2,type:"curriculum-planner-two-tabs",activePlan:"entrants",plans:{entrants:await parseSheet(first,embedded?.sheets?.[0]||embedded),"three-grades":await parseSheet(second,embedded?.sheets?.[1]||null)}};
  return parseSheet(first,embedded?.sheets?.[0]||embedded)
}
async function loadWorkFile(file){if(!file)throw new Error("파일을 선택하지 않았습니다");if(/\.xlsx$/i.test(file.name)||file.type.includes("spreadsheetml"))return importCurriculumXlsx(file);const value=JSON.parse(await file.text());if(!value.rows&&!value.plans)throw new Error("올바른 작업 파일이 아닙니다");return value}
function markTableSectionDividers(section){
  const rows=[...section.rows];
  rows.forEach((row,index)=>{
    for(const cell of row.cells){
      const end=index+Math.max(1,cell.rowSpan)-1;
      cell.classList.toggle("table-section-divider",
        end<rows.length-1&&rows[end].dataset.sectionDivider==="true");
    }
  });
}

function splitPrintRowSpans(section){
  let active=new Map(),mergeIndex=0;
  for(const row of section.rows){
    const cells=[...row.cells],next=new Map();
    let column=0;
    const insertContinuations=before=>{
      while(active.has(column)){
        const span=active.get(column),cell=span.cell.cloneNode(true);
        // Repeat labels for context, but print a merged choice credit only once.
        if(!cell.matches("[data-field-cell],.activity-section"))cell.textContent="";
        row.insertBefore(cell,before);
        if(span.remaining>1)next.set(column,{cell:span.cell,remaining:span.remaining-1});
        column+=cell.colSpan;
      }
    };
    for(const cell of cells){
      insertContinuations(cell);
      if(cell.rowSpan>1){
        if(cell.matches("[data-field-cell]"))cell.dataset.printMerge=String(mergeIndex++);
        next.set(column,{cell,remaining:cell.rowSpan-1});
      }
      cell.rowSpan=1;
      column+=cell.colSpan;
    }
    insertContinuations(null);
    active=next;
  }
}

function printableTable(){
  const clone=document.querySelector(".table-wrap table").cloneNode(true);
  clone.removeAttribute("style");
  clone.querySelector("colgroup col:last-child")?.remove();

  // The screen uses pixel widths. Print columns share the printable width proportionally.
  const weights=widthDefaults().slice(0,-1);
  const totalWeight=weights.reduce((sum,width)=>sum+width,0);
  clone.querySelectorAll("colgroup col").forEach((column,index)=>{
    column.style.width=(weights[index]/totalWeight*100)+"%";
  });

  clone.querySelector("thead tr:first-child th:last-child")?.remove();
  clone.querySelectorAll("tbody tr").forEach(row=>row.lastElementChild?.remove());
  clone.querySelectorAll("tfoot tr").forEach(row=>{
    const cell=row.lastElementChild;
    if(Number(cell?.colSpan)===3)cell.colSpan=2;
  });
  clone.querySelectorAll(".resizer,.delete,.merge-color,.merge-palette,.wrapped-select-text,.note-phrase-picker").forEach(el=>el.remove());
  clone.querySelectorAll("input:not([type=color]),select,textarea").forEach(el=>{
    const span=document.createElement("span");
    span.className="print-value";
    span.textContent=el.tagName==="SELECT"?el.selectedOptions[0]?.textContent||el.value:el.value;
    el.replaceWith(span);
  });
  for(const body of clone.tBodies)splitPrintRowSpans(body);
  if(clone.tFoot){
    splitPrintRowSpans(clone.tFoot);
    for(const row of [...clone.tFoot.rows]){
      row.classList.add("print-total-row");
      clone.tBodies[0].append(row);
    }
    clone.tFoot.remove();
  }
  return clone.outerHTML;
}

function paginatePrintTable(doc,printHeightMm){
  const table=doc.querySelector("table"),rows=[...table.tBodies[0].rows];
  if(!rows.length)return;
  const heading=doc.querySelector("h1"),info=doc.querySelector("body > p");
  const columns=table.querySelector("colgroup"),pageHeight=printHeightMm*96/25.4;
  const footerStart=rows.findIndex(row=>row.classList.contains("print-total-row"));
  const fragment=doc.createDocumentFragment();

  function buildPage(start,count){
    const page=doc.createElement("section"),pageTable=table.cloneNode(false);
    page.className="print-page";
    if(start===0)page.append(heading.cloneNode(true),info.cloneNode(true));
    pageTable.append(columns.cloneNode(true),table.tHead.cloneNode(true));
    const body=pageTable.createTBody(),merges=new Map();
    for(const source of rows.slice(start,start+count)){
      const row=source.cloneNode(true);
      for(const cell of row.querySelectorAll("[data-print-merge]")){
        const key=cell.dataset.printMerge,first=merges.get(key);
        if(first){
          first.rowSpan++;
          cell.remove();
        }else merges.set(key,cell);
      }
      body.append(row);
    }
    markTableSectionDividers(body);
    const frame=doc.createElement("div");
    frame.className="print-table-frame";
    frame.append(pageTable);
    page.append(frame);
    return page;
  }

  // Measure the rebuilt page with the actual merged cells before choosing its last subject.
  let start=0;
  while(start<rows.length){
    let low=1,high=Math.min(rows.length-start,Math.ceil(pageHeight/24)),count=1;
    while(low<=high){
      const middle=Math.floor((low+high)/2),probe=buildPage(start,middle);
      doc.body.replaceChildren(probe);
      if(probe.getBoundingClientRect().height<=pageHeight){
        count=middle;
        low=middle+1;
      }else high=middle-1;
    }
    if(footerStart-start>1&&start+count>=footerStart&&start+count<rows.length){
      count=footerStart-start-1;
    }
    fragment.append(buildPage(start,count));
    start+=count;
  }
  doc.body.replaceChildren(fragment);
}
async function exportTablePdf(){const popup=window.open("","_blank");if(!popup)return toast("PDF 창이 차단되었습니다. 팝업을 허용해 주세요");const largePaper=tracks().length>1,pageSize=largePaper?"A3 portrait":"A4 portrait",printWidth=largePaper?283:196,printHeight=largePaper?403:280,title=esc(`${school().name} 2027 교육과정 편제표`),info=esc(`${$("template").selectedOptions[0]?.textContent||state.template} · ${tracks().join(" · ")}`);popup.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title><style>@page{size:${pageSize};margin:7mm}@media screen{body{width:${printWidth}mm}}.print-page+.print-page{break-before:page;page-break-before:always}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;color:#17231c;font-family:Arial,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}h1{margin:0;text-align:center;font-size:23px!important;letter-spacing:-.03em}p{margin:4px 0 9px;text-align:center;color:#667068;font-size:10px}table{width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse;border:1px solid transparent;font-size:12px}thead{display:table-header-group;break-inside:avoid}table,tbody{break-inside:auto}tr{break-inside:avoid;page-break-inside:avoid}th,td{font-size:12px!important;height:24px;border:1px solid #aab2ab;padding:2px 3px;text-align:center;vertical-align:middle;white-space:normal;overflow-wrap:anywhere;line-height:1.25}th{background:#eef1eb;font-weight:700}thead tr:nth-child(2) th{background:#e2e9e3}thead tr:nth-child(3) th{background:#f7f8f5}.course,.type-cell{ text-align:center}.print-value{display:block;white-space:pre-wrap;overflow-wrap:anywhere;text-align:center}.merged-editor{display:flex;flex-direction:column;justify-content:center;gap:1px;min-height:30px;font-weight:700}.merged-editor label{display:block}.credit small{display:block;font-size:.78em}.print-table-frame{position:relative}.print-table-frame::after{content:"";position:absolute;inset:0 auto auto 0;width:calc(100% / 1.5);height:calc(100% / 1.5);box-sizing:border-box;border:1px solid #7c887f;transform:scale(1.5);transform-origin:top left;pointer-events:none;}.table-section-divider{position:relative;border-bottom-color:transparent}.table-section-divider::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;background:#7c887f;transform:scaleY(1.2);transform-origin:bottom;pointer-events:none;}.activity-start>td{border-top:1px solid #7c887f}.operation-boundary{border-right:1px solid #7c887f!important}.grade-boundary{border-right:1px solid #7c887f!important}.grading-boundary{border-left:1px solid #7c887f!important}.activity-row td{background:#eef4ea}.activity-row .activity-section{background:#dbe9d7;font-weight:700}.activity-row .activity-name{font-weight:700}.activity-row .activity-credit{background:#f5faf2}.print-total-row:last-child td{background:#e7aaa5}.print-total-row td{font-weight:700}</style></head><body><h1>${title}</h1><p>${info}</p>${printableTable()}</body></html>`);popup.document.close();await popup.document.fonts?.ready;if(popup.closed)return;paginatePrintTable(popup.document,printHeight);popup.onafterprint=()=>popup.close();setTimeout(()=>{if(!popup.closed){popup.focus();popup.print()}},100)}
function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
applyCatalog(catalogController.snapshot().records,{updateRows:true});
refreshCourseIndexes();schools.forEach(s=>$("school").add(new Option(s.name,s.id)));$("school").value=state.schoolId;if(!["entrant-general","entrant-special","entrant-focus"].includes(state.template))state.template=templateForSchool(school());$("template").value=state.template;
$("school").onchange=e=>{remember();state.schoolId=Number(e.target.value);state.template=templateForSchool(school());$("template").value=state.template;state.customTracks=[...schoolTracks()];migrate(tracks().length);state.columnWidths=[];setup();render()};
$("template").onchange=e=>{remember();state.template=e.target.value;save()};
function setup(){const s=school();refreshLatestSubmission(s.name);const threeGrades=activePlan==="three-grades",title=threeGrades?"3개학년 편성표":"교육과정 편제표";if(!["entrant-general","entrant-special","entrant-focus"].includes(state.template))state.template=templateForSchool(s);$("school").value=state.schoolId;$("template").value=state.template;$("school-info").textContent=s.ownership+" · "+s.type;$("hero-school-title").textContent=`2027학년도 ${s.name}`;document.querySelector(".hero h1 em").textContent=title;document.title=`2027학년도 ${s.name} ${title} · 오프라인`;$("tracks").innerHTML=tracks().map((t,i)=>`<span class="track-edit"><input data-track="${i}" value="${t.replaceAll('"','&quot;')}" aria-label="${i+1}번째 과정명"><button data-remove-track="${i}" title="과정 삭제">×</button></span>`).join("")}
$("tracks").onchange=e=>{if(e.target.dataset.track===undefined)return;remember();state.customTracks=[...tracks()];state.customTracks[Number(e.target.dataset.track)]=e.target.value.trim()||`과정 ${Number(e.target.dataset.track)+1}`;setup();render()};
$("tracks").onclick=e=>{
  if(e.target.dataset.removeTrack===undefined)return;
  if(tracks().length===1)return toast("과정은 최소 1개가 필요합니다");
  remember();
  const index=Number(e.target.dataset.removeTrack),oldCount=tracks().length,newCount=oldCount-1;
  const remapColumn=column=>{const grade=Math.floor(column/(oldCount*2)),within=column%(oldCount*2),track=Math.floor(within/2),semester=within%2;if(grade>=3||track===index)return null;const nextTrack=track>index?track-1:track;return grade*newCount*2+nextTrack*2+semester};
  state.customTracks=[...tracks()];state.customTracks.splice(index,1);
  state.rows=state.rows.map(r=>{const next=[];for(let g=0;g<3;g++)for(let t=0;t<oldCount;t++)if(t!==index)next.push((r.credits[g*oldCount*2+t*2]??""),(r.credits[g*oldCount*2+t*2+1]??""));return{...r,credits:next,creditTracks:newCount}});
  state.activities=state.activities.map(a=>{const next=[];for(let g=0;g<3;g++)for(let t=0;t<oldCount;t++)if(t!==index)next.push((a.credits[g*oldCount*2+t*2]??""),(a.credits[g*oldCount*2+t*2+1]??""));return{...a,credits:next}});
  state.merges=(state.merges||[]).map(item=>({...item,column:remapColumn(item.column)})).filter(item=>item.column!==null);
  state.creditHighlights=(state.creditHighlights||[]).map(item=>({...item,column:remapColumn(item.column)})).filter(item=>item.column!==null);
  state.selected=(state.selected||[]).map(item=>item.field?item:{...item,column:remapColumn(item.column)}).filter(item=>item.field||item.column!==null);
  state.activityTracks=newCount;state.columnWidths=[];setup();render();toast("과정을 삭제하고 기존 병합을 유지했습니다")
};
$("add-track-btn").onclick=()=>{remember();const oldCount=tracks().length;state.customTracks=[...tracks(),`과정 ${oldCount+1}`];migrate(state.customTracks.length);state.columnWidths=[];setup();render();toast("과정을 추가했습니다")};
$("school-row-btn").onclick=()=>add("학교지정");$("choice-row-btn").onclick=()=>add(unassignedChoiceSection);$("merge-btn").onclick=mergeFlexible;$("unmerge-btn").onclick=unmergeFlexible;$("clear-btn").onclick=()=>{state.selected=[];render()};$("load-btn").onclick=()=>$("file-input").click();$("file-input").onchange=async e=>{try{const x=JSON.parse(await e.target.files[0].text());if(!x.rows)throw 0;remember();state={...state,...x,selected:[],selectionMode:false};$("school").value=state.schoolId;$("template").value=state.template;setup();migrate(tracks().length);render();toast("작업을 불러왔습니다")}catch(x){toast("올바른 작업 파일이 아닙니다")}};$("xlsx-btn").onclick=exportExcel;$("table-pdf-btn").onclick=exportTablePdf
$("file-input").onchange=async e=>{const file=e.target.files?.[0];try{const imported=await loadWorkFile(file);remember();state={...state,...imported,selected:[],selectionMode:false};$("school").value=state.schoolId;$("template").value=state.template;setup();render();toast(/\.xlsx$/i.test(file.name)?"Excel 편제표를 불러왔습니다":"작업을 불러왔습니다")}catch(error){console.error(error);toast("불러올 수 있는 JSON 또는 Excel 파일이 아닙니다")}finally{e.target.value=""}};
$("width-reset-btn").onclick=()=>{remember();state.columnWidths=[];state.fitColumns=true;render();toast("열 너비를 초기화했습니다")};
$("auto-width-btn").onclick=()=>{remember();state.fitColumns=false;state.columnWidths=withPlanReadIndex(autoColumnWidths);render();toast("입력 내용에 맞게 열 너비를 조절했습니다")};
$("select-mode-btn").onclick=()=>{state.selectionMode=!state.selectionMode;if(!state.selectionMode)state.selected=[];render();toast(state.selectionMode?"셀 선택 모드를 켰습니다":"셀 선택 모드를 껐습니다")};
$("target-credits").onchange=e=>{remember();state.targetCredits=Math.max(192,Math.min(999,Number(e.target.value)||192));render();toast(`기준 총학점을 ${state.targetCredits}학점으로 변경했습니다`)};
document.addEventListener("keydown",e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.key.toLowerCase()!=="z"||e.shiftKey)return;e.preventDefault();if(document.activeElement?.matches("input,select,textarea"))document.activeElement.blur();undo()});

function mergeFlexible(){
  if(!state.selected.length)return toast("병합하거나 색칠할 학점 셀을 선택하세요");
  if(state.selected.some(item=>item.field)){
    merge();
    if(!state.selected.length){state.selectionMode=false;render()}
    return;
  }
  const columns=[...new Set(state.selected.map(item=>item.column))];
  if(columns.length!==1)return toast("같은 학기 열의 세로 셀만 선택하세요");
  const column=columns[0],indices=[...new Set(state.selected.map(item=>rowIndex(item.rowId)).filter(index=>index>=0))].sort((a,b)=>a-b);
  if(!indices.length)return toast("학점 셀을 선택하세요");
  const segments=[];
  indices.forEach(index=>{const last=segments.at(-1);if(last&&index===last.at(-1)+1)last.push(index);else segments.push([index])});
  remember();
  const color="#fff4d8",choiceGroupId=uid(),mergeable=segments.filter(segment=>segment.length>1),primary=mergeable[0],totalCredits=indices.reduce((sum,index)=>sum+effectiveCredit(index,column),0);
  state.creditHighlights=(state.creditHighlights||[]).filter(item=>item.column!==column||!indices.includes(rowIndex(item.rowId)));
  state.merges=state.merges.filter(item=>item.column!==column||!indices.some(index=>index>=rowIndex(item.startId)&&index<=rowIndex(item.endId)));
  segments.forEach(segment=>{
    if(segment.length===1){const originalValue=state.rows[segment[0]].credits[column]??"";state.rows[segment[0]].credits[column]="";state.creditHighlights.push({rowId:state.rows[segment[0]].id,column,color,choiceGroupId,originalValue});return}
    const isPrimary=segment===primary;
    state.merges.push({column,startId:state.rows[segment[0]].id,endId:state.rows[segment.at(-1)].id,pick:1,choiceCount:indices.length,totalCredits:isPrimary?(totalCredits||""):"",color,choiceGroupId,isPrimary});
    segment.slice(isPrimary?1:0).forEach(index=>state.rows[index].credits[column]="");
  });
  state.selected=[];state.selectionMode=false;render();
  toast(mergeable.length?`${mergeable.length}개 연속 구간을 병합했습니다`:"선택한 단일 셀에 선택군 색상을 표시했습니다");
}

function unmergeFlexible(){
  const creditSelections=state.selected.filter(item=>!item.field);
  const groupIds=new Set();
  creditSelections.forEach(item=>{
    const merged=mergeAt(item.rowId,item.column),highlight=(state.creditHighlights||[]).find(entry=>entry.rowId===item.rowId&&entry.column===item.column);
    if(merged?.choiceGroupId)groupIds.add(merged.choiceGroupId);
    if(highlight?.choiceGroupId)groupIds.add(highlight.choiceGroupId);
  });
  if(!groupIds.size)return unmerge();
  remember();
  groupIds.forEach(groupId=>{
    const primary=state.merges.find(item=>item.choiceGroupId===groupId&&item.isPrimary!==false);
    if(primary){const row=state.rows[rowIndex(primary.startId)];if(row)row.credits[primary.column]=primary.totalCredits??""}
    (state.creditHighlights||[]).filter(item=>item.choiceGroupId===groupId).forEach(item=>{const row=state.rows[rowIndex(item.rowId)];if(row)row.credits[item.column]=item.originalValue??""});
  });
  state.merges=state.merges.filter(item=>!groupIds.has(item.choiceGroupId));
  state.creditHighlights=(state.creditHighlights||[]).filter(item=>!groupIds.has(item.choiceGroupId));
  state.selected=[];render();toast("선택군 병합과 색상을 해제했습니다");
}
function createWorkFile(){
  const plans=allPlansSnapshot(),savedAt=new Date(),academicYear=window.CURRICULUM_DRIVE_CONFIG?.academicYear||2027;
  const schoolName=school().name;
  const bundle={version:2,type:"curriculum-planner-two-tabs",activePlan,plans,academicYear,schoolName,savedAt:savedAt.toISOString()};
  const name=window.CurriculumDrive.filename(academicYear,schoolName,savedAt);
  return {name,content:JSON.stringify(bundle,null,2)};
}
function formatSubmissionTime(date){
  const parts=new Intl.DateTimeFormat("ko-KR",{
    timeZone:"Asia/Seoul",year:"2-digit",month:"2-digit",day:"2-digit",
    hour:"2-digit",minute:"2-digit",hourCycle:"h23"
  }).formatToParts(date);
  const {year,month,day,hour,minute}=Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return `${year}년${month}월${day}일 ${hour}:${minute}`;
}

let latestSubmissionRequest=0, latestSubmissionSchool="";
async function refreshLatestSubmission(schoolName,force=false){
  const status=$("drive-latest-status");
  if(!force&&schoolName===latestSubmissionSchool)return;
  latestSubmissionSchool=schoolName;
  const requestId=++latestSubmissionRequest;
  status.textContent=schoolName+" 최신 제출 파일 확인 중…";
  try{
    const year=window.CURRICULUM_DRIVE_CONFIG?.academicYear||2027;
    const file=await window.CurriculumDrive.latest(year,schoolName);
    if(requestId!==latestSubmissionRequest)return;
    status.textContent=file
      ? "최신 제출 파일 · "+file.name+" · "+formatSubmissionTime(new Date(file.savedAt))
      : schoolName+" 제출 파일이 없습니다.";
  }catch(error){
    if(requestId!==latestSubmissionRequest)return;
    latestSubmissionSchool="";
    status.textContent="최신 제출 파일 조회 실패 · "+error.message;
  }
}

$("save-btn").onclick=()=>{
  const {name,content}=createWorkFile();
  download(name,content,"application/json");
  toast("두 편제표 작업 파일을 다운로드했습니다");
};
$("office-submit-btn").onclick=async()=>{
  const button=$("office-submit-btn"),status=$("drive-save-status");
  if(button.disabled)return;
  button.disabled=true;
  button.textContent="제출 중…";
  status.textContent="교육청 제출 중…";
  try{
    const schoolName=school().name;
    const {name,content}=createWorkFile();
    await window.CurriculumDrive.upload(name,content);
    const message="제출 완료 · "+formatSubmissionTime(new Date());
    status.textContent=message;
    toast(message);
    if(school().name===schoolName)refreshLatestSubmission(schoolName,true);
  }catch(error){
    status.textContent="제출 실패: "+error.message;
    toast("제출에 실패했습니다. 아래 상태를 확인해 주세요.");
  }finally{
    button.disabled=false;
    button.textContent="교육청 제출";
  }
};
$("file-input").onchange=async e=>{const file=e.target.files?.[0];try{const imported=await loadWorkFile(file);remember();if(imported.plans){planTabs.forEach(tab=>{const plan=imported.plans[tab.id];if(plan?.rows)localStorage.setItem(planStorageKey(tab.id),JSON.stringify({...plan,selected:[],selectionMode:false}))});activePlan=planTabs.some(tab=>tab.id===imported.activePlan)?imported.activePlan:"entrants";localStorage.setItem("curriculum-active-plan",activePlan);state={...createPlanState(activePlan),...(storedPlan(activePlan)||{}),selected:[],selectionMode:false}}else state={...state,...imported,selected:[],selectionMode:false};insertAfterId=null;undoStack.length=0;setup();migrate(tracks().length);renderPlanTabs();render();toast(imported.plans?"두 편제표 작업을 모두 불러왔습니다":/\.xlsx$/i.test(file.name)?"Excel 편제표를 불러왔습니다":"작업을 불러왔습니다")}catch(error){console.error(error);toast("불러올 수 있는 JSON 또는 Excel 파일이 아닙니다")}finally{e.target.value=""}};
$("plan-tabs").onclick=e=>{
  if(e.target.closest("#copy-to-three-grades-btn"))return copyEntrantsToThreeGrades();
  const button=e.target.closest("[data-plan-tab]");
  if(button)switchPlan(button.dataset.planTab);
};
$("fit-width-btn").onclick=()=>{state.fitColumns=true;render();toast("화면 폭에 맞춰 열 너비를 조절했습니다")};
const tableWrap=document.querySelector(".table-wrap"),topScroll=$("table-scroll-top");
topScroll.addEventListener("scroll",()=>{tableWrap.scrollLeft=topScroll.scrollLeft});
tableWrap.addEventListener("scroll",()=>{topScroll.scrollLeft=tableWrap.scrollLeft});
new ResizeObserver(()=>ensureWidths()).observe(tableWrap);
$("course-db-refresh").onclick=()=>syncCourseCatalog();
$("course-db-download").onclick=()=>download("과목DB.json",JSON.stringify(catalogController.snapshot(),null,2),"application/json");
$("table-font-down").onclick=()=>updateTableFontSize(-1);
$("table-font-up").onclick=()=>updateTableFontSize(1);
updateTableFontSize();
setup();migrate(tracks().length);renderPlanTabs();bind();bindResize();render();catalogStatus("ready",catalogController.snapshot());catalogController.start();
})();

/* Credit arrow navigation */
(function () {
  "use strict";
  const selector = 'input[data-credit],input[data-merge-total],input[data-activity],input[data-override="operationOverride"]';
  const editableCells = selector + ',textarea[data-override="typeOverride"]';
  function cells(table) {
    const rows = new Map([...table.querySelectorAll("tbody>tr,tfoot>tr.activity-row")].map((row,index)=>[row,index]));
    return [...table.querySelectorAll(editableCells)].filter(input => !input.disabled && !input.readOnly).map(input => {
      const td = input.closest("td"), row = rows.get(td.closest("tr"));
      const activity = input.dataset.activity?.split(":");
      const override = input.dataset.override;
      const col = override === "typeOverride" ? -2 : override === "operationOverride" ? -1
        : activity ? Number(activity[1]) : Number(td.dataset.col);
      const key = override ? override + ":" + input.dataset.id : input.dataset.credit ? "credit:" + input.dataset.credit
        : input.dataset.mergeTotal ? "merge:" + input.dataset.mergeTotal : "activity:" + input.dataset.activity;
      return { input, key, row, col, span: td.rowSpan || 1 };
    }).filter(cell => cell.row >= 0);
  }
  function nextCell(list, current, key) {
    const vertical = key === "ArrowUp" || key === "ArrowDown";
    const step = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
    const maxRow = Math.max(...list.map(cell => cell.row + cell.span - 1));
    const minCol = Math.min(...list.map(cell => cell.col));
    const maxCol = Math.max(...list.map(cell => cell.col));
    let row = current.row, col = current.col;
    if (key === "ArrowDown") row += current.span;
    else if (key === "ArrowUp") row--;
    else col += step;
    while (row >= 0 && row <= maxRow && col >= minCol && col <= maxCol) {
      const target = list.find(cell => cell.key !== current.key && cell.col === col && row >= cell.row && row < cell.row + cell.span);
      if (target) return target;
      if (vertical) row += step; else col += step;
    }
    return null;
  }
  document.addEventListener("keydown", event => {
    const table = event.target.closest(".table-wrap table");
    if (!table) return;
    if (!event.target.matches(selector) || !/^Arrow(Up|Down|Left|Right)$/.test(event.key)
      || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const list = cells(table), current = list.find(cell => cell.input === event.target);
    if (!current) return;
    event.preventDefault();
    const target = nextCell(list, current, event.key);
    if (!target) return;
    // Save the edited value before render() replaces the table's inputs.
    const changed = current.input.value !== current.input.defaultValue;
    if (changed)
      current.input.dispatchEvent(new Event("change", { bubbles: true }));
    const destination = changed ? cells(table).find(cell => cell.key === target.key)?.input : target.input;
    if (destination) {
      destination.focus({ preventScroll: true });
      if (destination.type !== "number") destination.select();
      destination.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, true);
})();

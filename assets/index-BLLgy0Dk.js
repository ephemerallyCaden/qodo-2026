const Ot={snapshot:"/api/snapshot",layout:"/api/layout",fog:"/api/fog",drones:"/api/drones",droneDetail:"/api/drone-detail",beacons:"/api/beacons",cochange:"/api/cochange",crew:"/api/crew",crewDetail:"/api/crew-detail",debris:"/api/debris",debrisDetail:"/api/debris-detail",imports:"/api/imports",unseen:"/api/unseen",diff:"/api/diff"},ly="star",cy="test",Qi={quizStart:"/api/quiz/start",summary:"/api/summary",chainStart:"/api/chain/start"},hy=["unasked","declined","not-installed","not-logged-in","too-old","cap-reached","timeout","invalid-output","agent-error","not-sendable"],uy=["secret","excluded","too-large","empty"],Fg={start:"/api/drill/start"},gf=["planet","file","line"],Og={maxFiles:12,misses:2},ea=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),xf=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,dy=/^f_[0-9a-f]{12,64}$/,fy=/^d_[0-9a-f]{12,64}$/,hc=8,py=4096,vf=2e5,yf=n=>typeof n=="number"&&Number.isInteger(n)&&n>=0&&n<=1e3,_f=n=>typeof n=="string"&&dy.test(n);function Ug(n){const t=[],e=a=>{t.length<=hc&&t.push(a)};if(!ea(n))return{ok:!1,errors:["the co-change view must be an object"]};n.schemaVersion!=="cochange.1"&&e('schemaVersion must be "cochange.1"'),(typeof n.head!="string"||!xf.test(n.head))&&e("head must be a full commit SHA"),typeof n.needsRescan!="boolean"&&e("needsRescan must be true or false");const i=n.dismissed;(typeof i!="number"||!Number.isInteger(i)||i<0)&&e("dismissed must be a whole number");const s=a=>{const l=n[a];return Array.isArray(l)&&l.length<=vf?l:(e(`${a} must be an array of at most ${vf}`),[])},r=new Set;s("files").forEach((a,l)=>{const c=`files[${l}]`;if(!ea(a)||!_f(a.fileId)){e(`${c}.fileId must be a file id`);return}r.has(a.fileId)&&e(`${c}.fileId is listed twice`),r.add(a.fileId);const h=a.path;(typeof h!="string"||h.length===0||h.length>py)&&e(`${c}.path must be a repo path`),a.home!=="star"&&(typeof a.home!="string"||!fy.test(a.home))&&e(`${c}.home must be a planet id or "star"`)});const o=(a,l)=>{(!_f(a)||!r.has(a))&&e(`${l} must name a file in files`)};return s("links").forEach((a,l)=>{const c=`links[${l}]`;if(!ea(a)){e(`${c} must be an object`);return}o(a.a,`${c}.a`),o(a.b,`${c}.b`),a.a===a.b&&e(`${c} must link two files`),yf(a.strengthMilli)||e(`${c}.strengthMilli must be 0..1000`)}),s("flags").forEach((a,l)=>{const c=`flags[${l}]`;if(!ea(a)){e(`${c} must be an object`);return}o(a.fileId,`${c}.fileId`),o(a.with,`${c}.with`),yf(a.strengthMilli)||e(`${c}.strengthMilli must be 0..1000`),(typeof a.at!="string"||!xf.test(a.at))&&e(`${c}.at must be a full commit SHA`)}),t.length===0?{ok:!0,value:n}:(t.length>hc&&t.splice(hc,1/0,"…and more"),{ok:!1,errors:t})}const Hr=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),my=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,gy=/^f_[0-9a-f]{12,64}$/,xy=/^d_[0-9a-f]{12,64}$/,uc=8,vy=4096,bf=1e6,dc=(n,t=0)=>typeof n=="number"&&Number.isSafeInteger(n)&&n>=t,Sf=n=>typeof n=="string"&&gy.test(n);function yy(n){const t=[],e=o=>{t.length<=uc&&t.push(o)};if(!Hr(n))return{ok:!1,errors:["the import view must be an object"]};n.schemaVersion!=="imports.1"&&e('schemaVersion must be "imports.1"'),(typeof n.head!="string"||!my.test(n.head))&&e("head must be a full commit SHA"),typeof n.needsRescan!="boolean"&&e("needsRescan must be true or false"),dc(n.read)||e("read must be a whole number");const i=o=>{const a=n[o];return Array.isArray(a)&&a.length<=bf?a:(e(`${o} must be an array of at most ${bf}`),[])},s=new Set;i("files").forEach((o,a)=>{const l=`files[${a}]`;if(!Hr(o)||!Sf(o.fileId)){e(`${l}.fileId must be a file id`);return}s.has(o.fileId)&&e(`${l}.fileId is listed twice`),s.add(o.fileId);const c=o.path;(typeof c!="string"||c.length===0||c.length>vy)&&e(`${l}.path must be a repo path`),o.home!=="star"&&(typeof o.home!="string"||!xy.test(o.home))&&e(`${l}.home must be a planet id or "star"`)});const r=(o,a)=>{(!Sf(o)||!s.has(o))&&e(`${a} must name a file in files`)};return i("links").forEach((o,a)=>{const l=`links[${a}]`;if(!Hr(o)){e(`${l} must be an object`);return}r(o.from,`${l}.from`),r(o.to,`${l}.to`),o.from===o.to&&e(`${l} must link two files`),dc(o.statements,1)||e(`${l}.statements must be a whole number of at least 1`)}),i("external").forEach((o,a)=>{const l=`external[${a}]`;if(!Hr(o)){e(`${l} must be an object`);return}r(o.fileId,`${l}.fileId`),dc(o.count,1)||e(`${l}.count must be a whole number of at least 1`)}),i("unread").forEach((o,a)=>{const l=`unread[${a}]`;if(!Hr(o)){e(`${l} must be an object`);return}r(o.fileId,`${l}.fileId`),o.why!=="size"&&o.why!=="budget"&&o.why!=="failed"&&e(`${l}.why must be "size", "budget" or "failed"`)}),t.length===0?{ok:!0,value:n}:(t.length>uc&&t.splice(uc,1/0,"…and more"),{ok:!1,errors:t})}const wf=5,Bg=160,_y={by:"summary by your agent",covers:"covers",cached:"cached",recorded:"recorded",sep:" · "},fc=n=>typeof n=="string"&&/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(n);function mi(n,t){const e=Math.min(n.length,t.length);for(let i=0;i<e;i++){const s=n.charCodeAt(i),r=t.charCodeAt(i);if(s!==r)return Mf(s)-Mf(r)}return n.length-t.length}function Mf(n){return n>=55296&&n<=57343?n+8192:n>=57344?n-2048:n}const Ef=24,Af=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Ps=(n,t=0)=>typeof n=="number"&&Number.isInteger(n)&&n>=t&&n<=Number.MAX_SAFE_INTEGER,by=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,Sy=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,wy=/^s_.+/,My=/^f_[0-9a-f]{12,64}$/,Vr={text:200,path:4096,files:2e4},Tf=n=>typeof n=="string"&&Sy.test(n)&&Number.isFinite(Date.parse(n))?Date.parse(n):null;function Ey(n,t){const e=Tf(n.startedAt),i=Tf(n.endedAt);return e===null&&t.push("startedAt must be a UTC time"),i===null&&t.push("endedAt must be a UTC time"),e===null||i===null?null:i<e?(t.push("endedAt must not be before startedAt"),null):[e,i]}function Ay(n,t,e,i){Ps(n)?t!==null&&Math.abs(n-(t[1]-t[0]))>=1e3&&i.push(`${e} must match startedAt and endedAt to the second`):i.push(`${e} must be a whole number of milliseconds`)}function Ty(n,t,e,i){Ps(n)||i.push(`${e[0]} must be a whole number`),Ps(t)?Ps(n)&&(t<n||n===0!=(t===0))&&i.push(`${e[1]} must be at least ${e[0]}, and 0 exactly when it is`):i.push(`${e[1]} must be a whole number`)}function Cy(n,t,e,i){if(!Array.isArray(n)||n.length!==Ef){i.push(`${e} must hold exactly ${Ef} slices`);return}if(!n.every(s=>Ps(s))){i.push(`${e} must be whole numbers`);return}t!==null&&n.reduce((s,r)=>s+r,0)!==t&&i.push(`${e} must add up to every edit`)}function Ry(n){if(!Af(n))return["the session detail must be an object"];const t=[];n.ok!==!0&&t.push("ok must be true"),n.schemaVersion!=="drone-detail.1"&&t.push('schemaVersion must be "drone-detail.1"'),(typeof n.head!="string"||!by.test(n.head))&&t.push("head must be a full commit SHA"),(typeof n.key!="string"||!wy.test(n.key)||n.key.length>Vr.text)&&t.push("key must be a session key (s_…)");const e=Array.isArray(n.files)?n.files:(t.push("files must be an array"),[]);e.length>Vr.files&&t.push(`files must hold at most ${Vr.files} entries`);let i=0;const s=new Set;e.forEach((o,a)=>{const l=`files[${a}]`;if(!Af(o)){t.push(`${l} must be an object`),i=null;return}(typeof o.fileId!="string"||!My.test(o.fileId))&&t.push(`${l}.fileId must be a file id (f_…)`),(typeof o.path!="string"||o.path.length===0||o.path.length>Vr.path)&&t.push(`${l}.path must be a non-empty string of at most ${Vr.path} characters`),Ps(o.edits,1)?i!==null&&(i+=o.edits):(t.push(`${l}.edits must be a whole number of at least 1`),i=null),s.add(o.fileId)}),s.size!==e.length&&t.push("file ids must be unique (1eabd165)"),Ty(n.otherFiles,n.otherEdits,["otherFiles","otherEdits"],t);const r=Ey(n,t);return typeof n.needsRescan!="boolean"?t.push("needsRescan must be a boolean"):n.needsRescan?(e.length>0||!Array.isArray(n.buckets)||n.buckets.length>0||n.otherFiles!==0||n.otherEdits!==0||n.spanMs!==0)&&t.push("needsRescan means no files, counts, buckets or span"):(Cy(n.buckets,i!==null&&Ps(n.otherEdits)?i+n.otherEdits:null,"buckets",t),Ay(n.spanMs,r,"spanMs",t)),t}function Cf(n){const t=n.lastIndexOf("/");return t<0?["",n]:[n.slice(0,t),n.slice(t+1)]}function cd(n,t){const[e,i]=Cf(n),[s,r]=Cf(t);return mi(e,s)||mi(i,r)}const Xn=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),uo=(n,t=0)=>typeof n=="number"&&Number.isInteger(n)&&n>=t&&n<=Number.MAX_SAFE_INTEGER,Gh=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,Iy=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,zg=/^p_[0-9a-f]{12,64}$/,Ly=/^f_[0-9a-f]{12,64}$/,Py=/^d_[0-9a-f]{12,64}$/,Dy=8,Rf=["captain","displayName","person","seed"];function Wg(n){const t=n.slice(0,Dy);return n.length>t.length&&t.push(`…and ${n.length-t.length} more`),{ok:!1,errors:t}}const $g=n=>typeof n=="string",If=n=>n==="star"||typeof n=="string"&&Py.test(n);function Gg(n){if(!Xn(n))return{ok:!1,errors:["the crew view must be an object"]};const t=[];n.schemaVersion!=="crew.1"&&t.push('schemaVersion must be "crew.1"'),(typeof n.head!="string"||!Gh.test(n.head))&&t.push("head must be a full commit SHA");const e=Array.isArray(n.members)?n.members:(t.push("members must be an array"),[]);e.forEach((s,r)=>{const o=`members[${r}]`;if(!Xn(s)){t.push(`${o} must be an object`);return}Object.keys(s).sort(mi).join()!==Rf.join()&&t.push(`${o} must have exactly ${Rf.join(", ")}`),(typeof s.person!="string"||!zg.test(s.person))&&t.push(`${o}.person must be a person id (p_…)`),$g(s.displayName)||t.push(`${o}.displayName must be a string`),(!uo(s.seed)||s.seed>4294967295)&&t.push(`${o}.seed must be a uint32`),typeof s.captain!="boolean"&&t.push(`${o}.captain must be a boolean`)});const i=e.flatMap(s=>Xn(s)&&typeof s.person=="string"?[s.person]:[]);return new Set(i).size!==i.length&&t.push("person ids must be unique"),i.some((s,r)=>r>0&&mi(i[r-1],s)>0)&&t.push("members must be in person-id order"),e.filter(s=>Xn(s)&&s.captain===!0).length>1&&t.push("there is at most one captain"),n.total!==e.length&&t.push("total must be the number of members"),uo(n.bots)||t.push("bots must be a count"),typeof n.needsRescan!="boolean"?t.push("needsRescan must be a boolean"):n.needsRescan&&(e.length>0||n.bots!==0)&&t.push("needsRescan means no members and no bots"),t.length===0?{ok:!0,value:n}:Wg(t)}function Ny(n){if(!Xn(n))return{ok:!1,errors:["the crew detail must be an object"]};if(n.ok!==!0)return n.error==="no-such-person"&&n.head===void 0?{ok:!0,value:n}:n.error==="unknown-head"&&typeof n.head=="string"&&Gh.test(n.head)?{ok:!0,value:n}:{ok:!1,errors:["a refusal must be no-such-person, or unknown-head with the current head"]};const t=[];n.schemaVersion!=="crew-detail.1"&&t.push('schemaVersion must be "crew-detail.1"'),(typeof n.head!="string"||!Gh.test(n.head))&&t.push("head must be a full commit SHA"),(typeof n.person!="string"||!zg.test(n.person))&&t.push("person must be a person id (p_…)"),$g(n.displayName)||t.push("displayName must be a string"),typeof n.captain!="boolean"&&t.push("captain must be a boolean");const e=n.lastActive;e!==null&&(typeof e!="string"||!Iy.test(e)||!Number.isFinite(Date.parse(e)))&&t.push("lastActive must be a UTC time or null");const i=Array.isArray(n.planets)?n.planets:(t.push("planets must be an array"),[]);i.forEach((a,l)=>{(!Xn(a)||!If(a.home)||!uo(a.touches,1))&&t.push(`planets[${l}] must be a body (a DirId or "star") with touches ≥ 1`)});const s=i.flatMap(a=>Xn(a)&&typeof a.home=="string"?[a.home]:[]);(new Set(s).size!==s.length||s.some((a,l)=>l>0&&mi(s[l-1],a)>0))&&t.push("planets must be unique and sorted by home");const r=Array.isArray(n.files)?n.files:(t.push("files must be an array"),[]);r.forEach((a,l)=>{const c=`files[${l}]`;if(!Xn(a)){t.push(`${c} must be an object`);return}(typeof a.fileId!="string"||!Ly.test(a.fileId))&&t.push(`${c}.fileId must be a file id`),(typeof a.path!="string"||a.path.length===0)&&t.push(`${c}.path must be a non-empty string`),If(a.home)||t.push(`${c}.home must be a DirId or "star"`),uo(a.touches,1)||t.push(`${c}.touches must be at least 1`)});const o=r.flatMap(a=>Xn(a)&&typeof a.path=="string"?[a.path]:[]);return o.some((a,l)=>l>0&&cd(o[l-1],a)>=0)&&t.push("files must be unique and in folder-then-name order"),uo(n.otherFiles)||t.push("otherFiles must be a count"),typeof n.needsRescan!="boolean"?t.push("needsRescan must be a boolean"):n.needsRescan&&(e!==null||i.length>0||r.length>0)?t.push("needsRescan means no lastActive, planets or files"):!n.needsRescan&&e===null&&t.push("lastActive is null only when needsRescan"),t.length===0?{ok:!0,value:n}:Wg(t)}const ky=200,Hg=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u,Fy=n=>typeof n=="string"&&n.trim()!==""&&n.length<=Bg&&!Hg.test(n),pc=n=>Object.keys(n).sort().join(",");function Oy(n){const t=s=>({ok:!0,value:s});if(!Xn(n))return{ok:!1,errors:["the summary must be an object"]};if(n.ok===!0){const s=[],r=pc(n);r!=="bullets,cached,ok,range"&&r!=="bullets,cached,ok,range,recorded"&&s.push("a summary has exactly ok, bullets, range, cached and (recorded)");const o=n.bullets;(!Array.isArray(o)||o.length<1||o.length>wf||!o.every(Fy))&&s.push(`bullets must be 1 to ${wf} plain lines of at most ${Bg} characters`);const a=n.range;return(!Xn(a)||pc(a)!=="commits,from,to"||!fc(a.from)||!fc(a.to)||!Number.isSafeInteger(a.commits)||a.commits<1)&&s.push("range must be {from, to, commits ≥ 1} with full SHAs"),typeof n.cached!="boolean"&&s.push("cached must be a boolean"),n.recorded!==void 0&&n.recorded!==!0&&s.push("recorded is true when present"),s.length===0?t(n):{ok:!1,errors:s}}if(n.ok!==!1)return{ok:!1,errors:["ok must be a boolean"]};const e=pc(n);if(n.error==="unknown-head"&&e==="error,head,ok"&&fc(n.head)||n.error==="not-found"&&e==="error,ok"||n.error==="not-sendable"&&e==="error,ok,why"&&uy.includes(n.why))return t(n);const i=n.detail;return n.error==="unavailable"&&(e==="error,ok,reason"||e==="detail,error,ok,reason")&&hy.includes(n.reason)&&(i===void 0||typeof i=="string"&&i.length<=ky&&!Hg.test(i))?t(n):{ok:!1,errors:["a refusal must be unknown-head, not-found, not-sendable or unavailable, with exactly its keys"]}}const Lf=[60,180],Uy=n=>n>=Lf[1]?2:n>=Lf[0]?1:0,By={unmerged:"HEAD doesn't have this work: git branch -d refuses it unless HEAD or its upstream has every commit; inspect it first",rebased:"rebased and merged: HEAD has every change (git cherry), but git branch -d refuses it; inspect it first",remoteUnmerged:"HEAD doesn't have this work and it's only on the remote: inspect it; Commet shows no delete for it",detached:"a detached worktree with commits on no branch: pruning would drop their last reference; keep them with git branch <name> <sha> first",worktreeAmbiguous:"its worktree's folder name isn't unique: find it with git worktree list",worktreeLocked:"its worktree is locked: git worktree unlock it first, if you mean to",hiddenCharacters:"the name holds invisible or direction-changing characters: no command is shown; inspect it with git branch --list"},ui=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),so=n=>typeof n=="number"&&Number.isInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER,Ya=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,zy=/^[0-9a-f]{7}$/,Wy=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,Vg=/^x_[0-9a-f]{12}$/,$y=/^d_[0-9a-f]{12,64}$/,Xg=new Set(["pr","branch","merged","agent"]),Gy=new Set(Object.values(By)),Pf=["ageStep","cls","home","id","lines","seed"],Hy=/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u,Vy=8;function qg(n){const t=n.slice(0,Vy);return n.length>t.length&&t.push(`…and ${n.length-t.length} more`),{ok:!1,errors:t}}const Hh=n=>n==="star"||typeof n=="string"&&$y.test(n),mc=n=>typeof n=="string"&&Wy.test(n)&&Number.isFinite(Date.parse(n)),Df=n=>n===null||typeof n=="string"&&n.length>0&&!Hy.test(n);function Yg(n){if(!ui(n))return{ok:!1,errors:["the debris view must be an object"]};const t=[];n.schemaVersion!=="debris.1"&&t.push('schemaVersion must be "debris.1"'),(typeof n.head!="string"||!Ya.test(n.head))&&t.push("head must be a full commit SHA");const e=Array.isArray(n.pieces)?n.pieces:(t.push("pieces must be an array"),[]);e.forEach((s,r)=>{const o=`pieces[${r}]`;if(!ui(s)){t.push(`${o} must be an object`);return}Object.keys(s).sort(mi).join()!==Pf.join()&&t.push(`${o} must have exactly ${Pf.join(", ")}`),(typeof s.id!="string"||!Vg.test(s.id))&&t.push(`${o}.id must be a debris id (x_…)`),Xg.has(s.cls)?s.cls==="pr"&&n.prs==="not-read"&&t.push(`${o} is a stale PR, but PRs are not read`):t.push(`${o}.cls must be pr, branch, merged or agent`),s.home!==null&&!Hh(s.home)&&t.push(`${o}.home must be a DirId, "star" or null`),s.ageStep!==0&&s.ageStep!==1&&s.ageStep!==2&&t.push(`${o}.ageStep must be 0, 1 or 2`),so(s.lines)||t.push(`${o}.lines must be a count`),(!so(s.seed)||s.seed>4294967295)&&t.push(`${o}.seed must be a uint32`)});const i=e.flatMap(s=>ui(s)&&typeof s.id=="string"?[s.id]:[]);return i.some((s,r)=>r>0&&mi(i[r-1],s)>=0)&&t.push("pieces must be unique and in id order"),n.total!==e.length&&t.push("total must be the number of pieces"),n.placed!==e.filter(s=>ui(s)&&s.home!==null).length&&t.push("placed must be the number of pieces with a home"),n.mass!==e.reduce((s,r)=>s+(ui(r)&&so(r.lines)?r.lines:0),0)&&t.push("mass must be the sum of lines"),so(n.unreadable)||t.push("unreadable must be a count"),n.prs!=="not-read"&&t.push('prs must be "not-read"'),typeof n.needsRescan!="boolean"?t.push("needsRescan must be a boolean"):n.needsRescan&&(e.length>0||n.unreadable!==0)&&t.push("needsRescan means no pieces and nothing unreadable"),t.length===0?{ok:!0,value:n}:qg(t)}function Xy(n){if(!ui(n))return{ok:!1,errors:["the debris detail must be an object"]};if(n.ok!==!0)return n.error==="no-such-item"&&n.head===void 0?{ok:!0,value:n}:n.error==="unknown-head"&&typeof n.head=="string"&&Ya.test(n.head)?{ok:!0,value:n}:{ok:!1,errors:["a refusal must be no-such-item, or unknown-head with the current head"]};const t=[];n.schemaVersion!=="debris-detail.1"&&t.push('schemaVersion must be "debris-detail.1"'),(typeof n.head!="string"||!Ya.test(n.head))&&t.push("head must be a full commit SHA"),(typeof n.id!="string"||!Vg.test(n.id))&&t.push("id must be a debris id (x_…)"),Xg.has(n.cls)||t.push("cls must be pr, branch, merged or agent"),n.name!==null&&(typeof n.name!="string"||n.name.length===0)&&t.push("name must be a non-empty string or null"),typeof n.remoteOnly!="boolean"&&t.push("remoteOnly must be a boolean");for(const a of["ageDays","aheadCount","lines","filesOutside"])so(n[a])||t.push(`${a} must be a count`);const e=n.lastCommit;(!ui(e)||typeof e.sha!="string"||!Ya.test(e.sha)||typeof e.short!="string"||!zy.test(e.short)||!e.sha.startsWith(e.short)||typeof e.subject!="string"||!mc(e.date))&&t.push("lastCommit must be a SHA, its 7-hex short form, a subject and a UTC date");const i=n.creator;(!ui(i)||typeof i.displayName!="string"||typeof i.captain!="boolean"||typeof i.agent!="boolean")&&t.push("creator must be a display name and two booleans"),(Array.isArray(n.sessions)?n.sessions:(t.push("sessions must be an array"),[])).forEach((a,l)=>{(!ui(a)||typeof a.key!="string"||a.key.length===0||a.model!==null&&typeof a.model!="string"||!mc(a.startedAt)||!mc(a.endedAt))&&t.push(`sessions[${l}] must be a key, a model or null, and two UTC times`)});const r=Array.isArray(n.planets)?n.planets:(t.push("planets must be an array"),[]);r.every(Hh)||t.push('planets must be DirIds or "star"'),r.some((a,l)=>l>0&&mi(r[l-1],a)>=0)&&t.push("planets must be unique and in codepoint order"),n.home!==null&&!Hh(n.home)?t.push('home must be a DirId, "star" or null'):n.home!==null&&!r.includes(n.home)&&t.push("home must be one of planets");const o=n.worktree;return o!==null&&(!ui(o)||typeof o.prunable!="boolean"||typeof o.locked!="boolean")&&t.push("worktree must be null or two booleans"),typeof n.rebased!="boolean"&&t.push("rebased must be a boolean"),Df(n.cleanup)||t.push("cleanup must be one line of printable text, or null"),Df(n.inspect)||t.push("inspect must be one line of printable text, or null"),n.warning!==null&&!Gy.has(n.warning)&&t.push("warning must be one of the contract's warnings, or null"),t.length===0?{ok:!0,value:n}:qg(t)}const fo=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Kg=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,qy=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,Nf=/^s_.+/,Yy=8,na=200;function Ky(n,t,e){if(!fo(n)){e.push(`${t} must be an object`);return}const i=(o,a)=>e.push(`${t}.${o} ${a}`),s=(o,a)=>{const l=n[o];l===null&&a||(typeof l!="string"||l.length===0||l.length>na)&&i(o,`must be a non-empty string of at most ${na} characters${a?" or null":""}`)};(typeof n.key!="string"||!Nf.test(n.key)||n.key.length>na)&&i("key","must be a session key (s_…)");const r=n.seed;(typeof r!="number"||!Number.isInteger(r)||r<0||r>4294967295)&&i("seed","must be a uint32"),s("tool",!1),n.kind!=="main"&&n.kind!=="subagent"&&i("kind","must be main or subagent"),n.parentKey!==null&&(typeof n.parentKey!="string"||!Nf.test(n.parentKey))&&i("parentKey","must be a session key or null"),s("agentType",!0);for(const o of["startedAt","endedAt"])(typeof n[o]!="string"||!qy.test(n[o])||!Number.isFinite(Date.parse(n[o])))&&i(o,"must be a UTC time");s("branch",!0),s("model",!0),typeof n.inferred!="boolean"&&i("inferred","must be a boolean"),n.home!==null&&(typeof n.home!="string"||n.home.length===0||n.home.length>na)&&i("home",'must be a body id, "star" or null')}function Zg(n){const t=n.slice(0,Yy);return n.length>t.length&&t.push(`…and ${n.length-t.length} more`),{ok:!1,errors:t}}function Zy(n){if(!fo(n))return{ok:!1,errors:["the session detail must be an object"]};if(n.ok!==!0)return n.error==="no-such-session"&&n.head===void 0?{ok:!0,value:n}:n.error==="unknown-head"&&typeof n.head=="string"&&Kg.test(n.head)?{ok:!0,value:n}:{ok:!1,errors:["a refusal must be no-such-session, or unknown-head with the current head"]};const t=Ry(n);return t.length===0?{ok:!0,value:n}:Zg(t)}function Jg(n){const t=[];if(!fo(n))return{ok:!1,errors:["the drone view must be an object"]};n.schemaVersion!=="drones.1"&&t.push('schemaVersion must be "drones.1"'),(typeof n.head!="string"||!Kg.test(n.head))&&t.push("head must be a full commit SHA");const e=Array.isArray(n.sessions)?n.sessions:(t.push("sessions must be an array"),[]);e.forEach((r,o)=>Ky(r,`sessions[${o}]`,t));const i=e.flatMap(r=>fo(r)&&typeof r.key=="string"?[r.key]:[]);new Set(i).size!==i.length&&t.push("session keys must be unique");const s=e.filter(r=>fo(r)&&r.home!==null).length;return n.total!==e.length&&t.push("total must be the number of sessions"),n.placed!==s&&t.push("placed must be the number of sessions with a home"),typeof n.needsRescan!="boolean"?t.push("needsRescan must be a boolean"):n.needsRescan&&s>0&&t.push("needsRescan means no session has a home"),t.length===0?{ok:!0,value:n}:Zg(t)}const jg=3,Ul=5,Vh=120,kf=1e3,Jy=/[\p{Cc}\p{Zl}\p{Zp}\p{Cs}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u,jy=n=>n.trim();function hd(n){return typeof n!="string"?"the note must be text":n.trim()===""?"the note is empty":Jy.test(n)?"the note must be one line of plain text, without control characters":n!==n.trim()?"the note must not start or end with spaces":[...n].length>Vh?`the note is longer than ${Vh} characters`:null}const Ff=1.13,Of=.1,Uf=.04,Kn={halo:Ff,lump:Of,grain:Uf,reach:Ff+Of+Uf};function Qg(n,t){const e=t===1?0:1-2*n/(t-1),i=Math.sqrt(Math.max(0,1-e*e)),s=n*Math.PI*(3-Math.sqrt(5));return[Math.cos(s)*i,e,Math.sin(s)*i]}const Be=30,Ui=48,fr=Be*Ui,os={surface:2,clouds:3,moons:2,lava:2,starSpin:1,starChurn:1},Qy=720,ia=Be*Qy,t_=0;function Bn(n){return(Math.floor(n)%fr+fr)%fr/fr}function Ni(n,t){return Bn(n)*Math.PI*2*t}function ud(n){return(Math.floor(n)%ia+ia)%ia/ia*Math.PI*2}function e_(n,t){return t?t_:Math.floor(n)}function Fr(n){let t=n|0;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}const po=n=>n-Math.floor(n),Xh=(Math.sqrt(5)-1)/2,Bf=[.7548776662466927,.5698402909980532],n_=1e4,zf=["lush","ocean","ice"];function i_(n,t){switch(n){case"lava":return"lava";case"toxic":return"toxic";case"ash":return"desert";case"healthy":return zf[(t>>>0)%zf.length]}}const Ho=.06,mo=.07,Wf={first:1.36,step:.05},bl=n=>n/n_;function s_(n,t,e,i){return{fileId:t,testOf:e,slot:i,orbit:n*(Wf.first+Wf.step*i)+Ho,incl:.2+.3*po(i*Xh),yaw:po(.5+i*Bf[1])*Math.PI*2,offset:po(.15+i*Bf[0])}}function r_(n){const t=bl(n.radiusMilli);return{dirId:n.dirId,path:n.path,band:n.health.band,look:i_(n.health.band,n.biomeSeed),seed:n.biomeSeed,radius:t,orbit:bl(n.slot.radiusMilli),phase:n.slot.phaseMilliturn/1e3,slot:n.slot.index,moons:n.moons.map(e=>s_(t,e.fileId,e.testOf,e.slot)),surface:{cells:n.surface.grid.cells,settlements:n.surface.settlements.map(e=>({fileId:e.fileId,cell:e.cell}))},counts:{loc:n.loc,moons:n.moons.length,moonOverflow:n.moonOverflow,settlements:n.surface.settlements.length,surfaceOverflow:n.surface.overflow,debtUnknownFiles:n.health.debtUnknownFiles,markersPerKlocMilli:n.health.markersPerKlocMilli,qodoOpen:n.health.qodoOpen,qodoUnknown:n.health.qodoUnknown}}}function Bl(n){return Math.max(n.radius*1.15,...n.moons.map(t=>t.orbit+Ho))}function o_(n){const t=n.planets.map(r_),e=bl(n.constants.maxPlanetRadiusMilli),i=t.length?Math.min(...t.map(c=>c.orbit)):bl(n.constants.slotSpacingMilli)+e,s=Math.max(.6,i-e),r=Math.min(e,Math.max(.3,s*.5)),o=r+(s-r)*.5,a=n.star.moonlets.map(c=>({fileId:c.fileId,slot:c.slot,orbit:o,incl:.15*(po(c.slot*Xh)-.5),offset:po(c.slot*Xh)})),l=Math.max(r,a.length?o+mo:0,...t.map(c=>c.orbit+Bl(c)));return{star:{radius:r,moonlets:a,moonletOverflow:n.star.moonletOverflow,testData:n.star.testData},planets:t,extent:l}}function jn(n,t){const e=n.phase*Math.PI*2+ud(t);return[Math.cos(e)*n.orbit,0,-Math.sin(e)*n.orbit]}function zl(n,t){const e=Ni(t,os.moons)+n.offset*Math.PI*2,i=Math.cos(e)*n.orbit,s=-Math.sin(e)*n.orbit*Math.sin(n.incl),r=Math.sin(e)*n.orbit*Math.cos(n.incl),o=Math.cos(n.yaw),a=Math.sin(n.yaw);return[i*o+r*a,s,-i*a+r*o]}function a_(n,t,e){const[i,s,r]=Qg(t,n.surface.cells),o=Ni(e,os.surface),a=Math.cos(o),l=Math.sin(o);return[i*a-r*l,s,i*l+r*a]}function $f(n,t){return zl({orbit:n.orbit,incl:n.incl,yaw:0,offset:n.offset},t)}const Gf=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Hf=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,l_=/^f_[0-9a-f]{12,64}$/,c_=/^d_[0-9a-f]{12,64}$/,h_=8,u_=4096,d_=(n,t)=>{if(t.length===0)return{ok:!0,value:n};const e=t.slice(0,h_);return t.length>e.length&&e.push(`…and ${t.length-e.length} more`),{ok:!1,errors:e}};function f_(n,t){if(!Gf(n)){t.push("the beacon view must be an object");return}n.schemaVersion!=="beacons.1"&&t.push('schemaVersion must be "beacons.1"'),(typeof n.head!="string"||!Hf.test(n.head))&&t.push("head must be a full commit SHA");const e=n.unplaced;(typeof e!="number"||!Number.isInteger(e)||e<0)&&t.push("unplaced must be a whole number");const i=n.beacons;if(!Array.isArray(i)||i.length>kf){t.push(`beacons must be an array of at most ${kf}`);return}i.forEach((s,r)=>{const o=`beacons[${r}]`;if(!Gf(s)){t.push(`${o} must be an object`);return}(typeof s.fileId!="string"||!l_.test(s.fileId))&&t.push(`${o}.fileId must be a file id`);const a=s.path;(typeof a!="string"||a.length===0||a.length>u_)&&t.push(`${o}.path must be a repo path`),s.home!=="star"&&(typeof s.home!="string"||!c_.test(s.home))&&t.push(`${o}.home must be a planet id or "star"`),(typeof s.at!="string"||!Hf.test(s.at))&&t.push(`${o}.at must be a full commit SHA`),hd(s.text)!==null&&t.push(`${o}.text must be one plain line of at most 120 characters`)})}function t0(n){const t=[];return f_(n,t),d_(n,t)}function sa(n,t){if(!n)return{spots:[],unplaced:0};const e=new Map(t.planets.map((o,a)=>[o.dirId,a])),i=new Map;let s=n.unplaced;for(const o of n.beacons){const a=o.home==="star"?-1:e.get(o.home);if(a===void 0){s++;continue}const l=i.get(a);l?l.unshift(o.text):i.set(a,[o.text])}return{spots:[...i.keys()].sort((o,a)=>o<0?1:a<0?-1:o-a).map(o=>({planet:o,notes:i.get(o)})),unplaced:s}}function e0(n,t,e){const i=t.planet>=0?n.planets[t.planet]:void 0;return i?{centre:jn(i,e),radius:i.radius}:{centre:[0,0,0],radius:n.star.radius*Kn.reach}}const p_=(n,t,e)=>`${n} ${n===1?t:e}`;function Vf(n,t){if(n===0&&t===0)return null;const e=n>0?p_(n,"beacon","beacons"):"no beacons";return t>0?`${e} (+${t} not placed)`:e}const m_=["fogged","haze","clear"],Xf={start:5},dd=(n,t)=>t<=0?0:Math.floor(n*100/t),g_=["lava","toxic","ash","healthy"],x_=["root-file","unmatched-test"],v_=["content","outer"],y_=[...m_],n0=["agent","mixed","self-committed-agent-written","teammate","unknown","lineage-unknown"],gc=8,__=4096,Ka=n=>typeof n=="object"&&n!==null&&!Array.isArray(n);class Vo{errors=[];fail(t,e){this.errors.push(`${t} ${e}`)}obj(t,e){return Ka(t)?t:(this.fail(e,"must be an object"),null)}arr(t,e){return Array.isArray(t)?t:(this.fail(e,"must be an array"),[])}int(t,e,i=0,s=Number.MAX_SAFE_INTEGER){typeof t!="number"||!Number.isInteger(t)?this.fail(e,"must be an integer"):(t<i||t>s)&&this.fail(e,`must be between ${i} and ${s}`)}str(t,e,i=""){typeof t!="string"||t.length===0?this.fail(e,"must be a non-empty string"):i&&!t.startsWith(i)&&this.fail(e,`must start with "${i}"`)}oneOf(t,e,i){(typeof t!="string"||!i.includes(t))&&this.fail(e,`must be one of ${i.join(", ")}`)}nullableInt(t,e){t!==null&&this.int(t,e)}nullableStr(t,e){t!==null&&this.str(t,e)}counts(t,e){const i=["total","fogged","haze","clear"];for(const l of i)this.int(t[l],`${e}.${l}`);const[s,r,o,a]=i.map(l=>t[l]);[s,r,o,a].every(l=>typeof l=="number")&&r+o+a!==s&&this.fail(`${e}`,"fogged, haze and clear must add up to total")}result(t){if(this.errors.length===0)return{ok:!0,value:t};const e=this.errors.slice(0,gc);return this.errors.length>gc&&e.push(`…and ${this.errors.length-gc} more`),{ok:!1,errors:e}}}function i0(n,t,e){const i=n.obj(t,e);i&&(n.oneOf(i.band,`${e}.band`,g_),n.int(i.markersPerKlocMilli,`${e}.markersPerKlocMilli`),n.int(i.debtUnknownFiles,`${e}.debtUnknownFiles`),n.nullableInt(i.qodoOpen,`${e}.qodoOpen`),typeof i.qodoUnknown!="boolean"&&n.fail(`${e}.qodoUnknown`,"must be a boolean"))}function b_(n,t,e){const i=n.obj(t,e);i&&(n.str(i.fileId,`${e}.fileId`,"f_"),n.str(i.dirId,`${e}.dirId`,"d_"),n.int(i.cell,`${e}.cell`),n.int(i.loc,`${e}.loc`),n.int(i.size,`${e}.size`,1,4),i0(n,i.health,`${e}.health`))}function S_(n,t,e){const i=n.obj(t,e);if(!i)return;n.str(i.dirId,`${e}.dirId`,"d_"),n.str(i.path,`${e}.path`),n.oneOf(i.zone,`${e}.zone`,v_),n.int(i.bornSeq,`${e}.bornSeq`);const s=n.obj(i.slot,`${e}.slot`);s&&(n.int(s.index,`${e}.slot.index`),n.int(s.radiusMilli,`${e}.slot.radiusMilli`,1),n.int(s.phaseMilliturn,`${e}.slot.phaseMilliturn`,0,999)),n.int(i.radiusMilli,`${e}.radiusMilli`,1),n.int(i.loc,`${e}.loc`),n.int(i.biomeSeed,`${e}.biomeSeed`,-2147483648,2**32-1),i0(n,i.health,`${e}.health`);const r=n.obj(i.surface,`${e}.surface`);if(r){const o=n.obj(r.grid,`${e}.surface.grid`);o&&(o.kind!=="fibonacci"&&n.fail(`${e}.surface.grid.kind`,'must be "fibonacci"'),n.int(o.cells,`${e}.surface.grid.cells`,1,__)),n.arr(r.continents,`${e}.surface.continents`).forEach((a,l)=>{const c=n.obj(a,`${e}.surface.continents[${l}]`);c&&(n.str(c.dirId,`${e}.surface.continents[${l}].dirId`,"d_"),n.int(c.seedCell,`${e}.surface.continents[${l}].seedCell`))}),n.arr(r.settlements,`${e}.surface.settlements`).forEach((a,l)=>b_(n,a,`${e}.surface.settlements[${l}]`)),n.int(r.overflow,`${e}.surface.overflow`)}n.arr(i.moons,`${e}.moons`).forEach((o,a)=>{const l=n.obj(o,`${e}.moons[${a}]`);l&&(n.str(l.fileId,`${e}.moons[${a}].fileId`,"f_"),n.int(l.slot,`${e}.moons[${a}].slot`))}),n.int(i.moonOverflow,`${e}.moonOverflow`)}function s0(n){const t=new Vo,e=t.obj(n,"layout");if(!e)return t.result(n);if(e.schemaVersion!=="layout.1")return t.fail("layout.schemaVersion",`must be "layout.1" (got ${JSON.stringify(e.schemaVersion)})`),t.result(n);const i=t.obj(e.source,"layout.source");i&&(t.str(i.repoId,"layout.source.repoId"),t.str(i.head,"layout.source.head"),t.arr(i.roots,"layout.source.roots").forEach((o,a)=>t.str(o,`layout.source.roots[${a}]`)));const s=t.obj(e.constants,"layout.constants");s&&(t.int(s.slotSpacingMilli,"layout.constants.slotSpacingMilli",1),t.int(s.maxPlanetRadiusMilli,"layout.constants.maxPlanetRadiusMilli",1),t.int(s.moonCap,"layout.constants.moonCap"));const r=t.obj(e.star,"layout.star");return r&&(t.str(r.repoId,"layout.star.repoId"),t.arr(r.moonlets,"layout.star.moonlets").forEach((o,a)=>{const l=t.obj(o,`layout.star.moonlets[${a}]`);l&&(t.str(l.fileId,`layout.star.moonlets[${a}].fileId`,"f_"),t.oneOf(l.kind,`layout.star.moonlets[${a}].kind`,x_),t.int(l.slot,`layout.star.moonlets[${a}].slot`))}),t.int(r.moonletOverflow,"layout.star.moonletOverflow"),t.int(r.testData,"layout.star.testData")),t.arr(e.planets,"layout.planets").forEach((o,a)=>S_(t,o,`layout.planets[${a}]`)),t.result(n)}function w_(n){const t=new Vo,e=t.obj(n,"fog");if(!e)return t.result(n);if(e.schemaVersion!=="fog.2")return t.fail("fog.schemaVersion",`must be "fog.2" (got ${JSON.stringify(e.schemaVersion)})`),t.result(n);t.str(e.head,"fog.head"),t.nullableStr(e.baseline,"fog.baseline"),typeof e.charted!="boolean"&&t.fail("fog.charted","must be a boolean"),t.arr(e.files,"fog.files").forEach((s,r)=>{const o=`fog.files[${r}]`,a=t.obj(s,o);a&&(t.str(a.fileId,`${o}.fileId`,"f_"),t.oneOf(a.state,`${o}.state`,y_),t.arr(a.reasons,`${o}.reasons`).forEach((l,c)=>t.oneOf(l,`${o}.reasons[${c}]`,n0)),t.nullableStr(a.since,`${o}.since`))}),t.arr(e.planets,"fog.planets").forEach((s,r)=>{const o=t.obj(s,`fog.planets[${r}]`);o&&(t.str(o.dirId,`fog.planets[${r}].dirId`,"d_"),t.counts(o,`fog.planets[${r}]`))});const i=t.obj(e.star,"fog.star");return i&&t.counts(i,"fog.star"),M_(t,e),t.result(n)}function qf(n,t,e){const i=n.obj(t,e);if(!i)return;n.int(i.weight,`${e}.weight`),n.int(i.clearWeight,`${e}.clearWeight`),typeof i.weight=="number"&&typeof i.clearWeight=="number"&&i.clearWeight>i.weight&&n.fail(`${e}.clearWeight`,"must not exceed weight");const s=n.arr(i.start,`${e}.start`);s.length>Xf.start&&n.fail(`${e}.start`,`must hold at most ${Xf.start} files`),s.forEach((r,o)=>{const a=n.obj(r,`${e}.start[${o}]`);a&&(n.str(a.fileId,`${e}.start[${o}].fileId`,"f_"),n.str(a.path,`${e}.start[${o}].path`),n.oneOf(a.state,`${e}.start[${o}].state`,["fogged","haze"]),n.int(a.weight,`${e}.start[${o}].weight`,1))})}function M_(n,t){const e=n.obj(t.mastery,"fog.mastery");if(!e)return;const i=Array.isArray(t.files)?t.files:[],s=n.arr(e.files,"fog.mastery.files");s.length!==i.length&&n.fail("fog.mastery.files","must hold one weight per file of fog.files"),s.forEach((a,l)=>{const c=n.obj(a,`fog.mastery.files[${l}]`);c&&(c.fileId!==(Ka(i[l])?i[l].fileId:void 0)&&n.fail(`fog.mastery.files[${l}].fileId`,"must be fog.files' file at the same place"),n.int(c.weight,`fog.mastery.files[${l}].weight`,1))});const r=Array.isArray(t.planets)?t.planets:[],o=n.arr(e.planets,"fog.mastery.planets");o.length!==r.length&&n.fail("fog.mastery.planets","must hold one entry per planet of fog.planets"),o.forEach((a,l)=>{const c=`fog.mastery.planets[${l}]`;Ka(a)&&a.dirId!==(Ka(r[l])?r[l].dirId:void 0)&&n.fail(`${c}.dirId`,"must be fog.planets' planet at the same place"),qf(n,a,c)}),qf(n,e.star,"fog.mastery.star"),n.errors.length===0&&E_(n,t)}function E_(n,t){const e=t.mastery,i=new Map(t.files.map((a,l)=>[a.fileId,{state:a.state,weight:e.files[l].weight}]));let s=0,r=0;e.files.forEach((a,l)=>{s+=a.weight,t.files[l].state==="clear"&&(r+=a.weight)});const o=[...e.planets.map((a,l)=>({b:a,counts:t.planets[l],at:`fog.mastery.planets[${l}]`})),{b:e.star,counts:t.star,at:"fog.mastery.star"}];o.reduce((a,l)=>a+l.b.weight,0)!==s&&n.fail("fog.mastery","the bodies' weights must add up to the files' weights"),o.reduce((a,l)=>a+l.b.clearWeight,0)!==r&&n.fail("fog.mastery","the bodies' clear weights must add up to the clear files' weights");for(const{b:a,counts:l,at:c}of o){(a.weight<l.total||a.clearWeight<l.clear)&&n.fail(c,"must weigh at least 1 per file and per clear file");const h=new Set;a.start.forEach((u,d)=>{const f=i.get(u.fileId);!f||f.state==="clear"||f.state!==u.state||f.weight!==u.weight?n.fail(`${c}.start[${d}]`,"must be a file of fog.files not yet clear, at its level and weight"):h.has(u.fileId)&&n.fail(`${c}.start[${d}]`,"must not repeat a file"),h.add(u.fileId)}),a.start.some((u,d)=>d>0&&u.weight>a.start[d-1].weight)&&n.fail(`${c}.start`,"must be heaviest first")}}const A_=["modified","added","deleted","renamed","mode"],T_=[" ","+","-","\\"];function r0(n,t,e){n.str(t.error,`${e}.error`),t.head!==void 0&&n.str(t.head,`${e}.head`)}function C_(n){const t=new Vo,e=t.obj(n,"unseen");return e?e.ok!==!0?(r0(t,e,"unseen"),t.result(n)):(t.str(e.at,"unseen.at"),t.nullableStr(e.home,"unseen.home"),t.arr(e.files,"unseen.files").forEach((i,s)=>{const r=`unseen.files[${s}]`,o=t.obj(i,r);o&&(t.str(o.fileId,`${r}.fileId`,"f_"),t.str(o.path,`${r}.path`),t.str(o.since,`${r}.since`),t.arr(o.reasons,`${r}.reasons`).forEach((a,l)=>t.oneOf(a,`${r}.reasons[${l}]`,n0)))}),t.result(n)):t.result(n)}function R_(n){const t=new Vo,e=t.obj(n,"diff");return e?e.ok!==!0?(r0(t,e,"diff"),t.result(n)):(t.str(e.fileId,"diff.fileId","f_"),t.str(e.at,"diff.at"),t.nullableStr(e.since,"diff.since"),t.nullableStr(e.base,"diff.base"),typeof e.truncated!="boolean"&&t.fail("diff.truncated","must be a boolean"),t.int(e.shownLines,"diff.shownLines"),t.arr(e.sections,"diff.sections").forEach((i,s)=>{const r=`diff.sections[${s}]`,o=t.obj(i,r);o&&(t.oneOf(o.status,`${r}.status`,A_),t.str(o.path,`${r}.path`),t.nullableStr(o.oldPath,`${r}.oldPath`),typeof o.binary!="boolean"&&t.fail(`${r}.binary`,"must be a boolean"),t.arr(o.hunks,`${r}.hunks`).forEach((a,l)=>{const c=t.obj(a,`${r}.hunks[${l}]`);c&&(t.str(c.header,`${r}.hunks[${l}].header`,"@@"),t.arr(c.lines,`${r}.hunks[${l}].lines`).forEach((h,u)=>{(typeof h!="string"||!T_.includes(h[0]??""))&&t.fail(`${r}.hunks[${l}].lines[${u}]`,"must start with a diff mark")}))}))}),t.result(n)):t.result(n)}function I_(n,t,e){n.str(t,e),typeof t=="string"&&t.length>0&&t.split("/").some(i=>i===""||i==="."||i==="..")&&n.fail(e,"must be a repository-relative path")}function L_(n){const t=new Vo,e=t.obj(n,"snapshot");if(!e)return t.result(n);if(e.schemaVersion!=="0.2")return t.fail("snapshot.schemaVersion",`must be "0.2" (got ${JSON.stringify(e.schemaVersion)})`),t.result(n);const i=t.obj(e.repo,"snapshot.repo");t.str(i?.head,"snapshot.repo.head");const s=(a,l)=>{const c=new Set,h=new Set;return t.arr(e[a],`snapshot.${a}`).flatMap((u,d)=>{const f=`snapshot.${a}[${d}]`,p=t.obj(u,f);return p?(t.str(p.id,`${f}.id`,l),I_(t,p.path,`${f}.path`),c.has(p.id)&&t.fail(`${f}.id`,"is repeated"),h.has(p.path)&&t.fail(`${f}.path`,"is repeated"),c.add(p.id),h.add(p.path),[{id:p.id,path:p.path}]):[]})},r=s("dirs","d_"),o=s("files","f_");return t.result({head:i?.head,dirs:r,files:o})}const Yf="tour.1";class ge extends Error{constructor(t,e=[]){super([t,...e].join(`
`)),this.title=t,this.detail=e}title;detail}function We(n,t,e,i){let s;try{s=JSON.parse(n)}catch{throw new ge(`The ${t} from ${e} is not JSON.`)}const r=i(s);if(!r.ok)throw new ge(`The ${t} from ${e} is invalid.`,r.errors);return r.value}const P_=(n,t)=>We(n,"layout",t,s0),D_=(n,t)=>We(n,"fog view",t,w_),N_=(n,t)=>We(n,"drone view",t,Jg),k_=(n,t)=>We(n,"crew view",t,Gg),F_=(n,t)=>We(n,"beacon view",t,t0),O_=(n,t)=>We(n,"debris view",t,Yg),U_=(n,t)=>We(n,"co-change view",t,Ug),B_=(n,t)=>We(n,"import view",t,yy),z_=(n,t)=>We(n,"file list",t,L_),W_=(n="haiku",t=40)=>{const e={ok:!0,consent:"granted",available:!0,capLeft:t,dailyCap:t,model:n,recorded:!0};return{status:async()=>e,consent:async()=>e}};function ls(n,t){switch(n){case"unasked":return{text:"AI missions are off for this repo.",next:"Turn them on to let your own agent write the questions."};case"declined":return{text:"You turned AI missions off for this repo.",next:"Turn them on again here, or run `commet agent on`."};case"not-installed":return{text:"No agent CLI was found on this computer.",next:"Install Claude Code, then try again."};case"not-logged-in":return{text:"Your agent CLI isn't logged in.",next:"Run `claude` in a terminal and log in, then try again."};case"too-old":return{text:"Your Claude Code is too old for Commet's safe mode.",next:"Update Claude Code, then try again."};case"cap-reached":return{text:t?`Today's cap of ${t.dailyCap} agent calls is used.`:"Today's cap of agent calls is used.",next:"It resets tomorrow. `commet agent on --cap <n>` raises it."};case"timeout":return{text:"The agent took too long to answer.",next:"Try again."};case"invalid-output":return{text:"The agent's answer couldn't be used.",next:"Try again: it asks for fresh questions."};case"agent-error":return{text:"The agent call failed.",next:"Try again, or run `claude` in a terminal to check it works."};case"not-sendable":return{text:"This file is never sent to an agent: it holds a secret, the scan leaves it out, or it is too large.",next:"Pick another file, or review its diff instead."}}}const mn=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i};function $_(n){const t=n.consent==="granted";return{title:t?"Your own agent writes your quiz questions":"Let your own agent write quiz questions?",paragraphs:["Commet can ask the coding agent you already use (your Claude Code, run with no tools) to write quiz questions and teammate summaries for this repo.",`It runs on your computer under your own login, with model ${n.model} and at most ${n.dailyCap} calls a day. Commet itself uploads nothing.`,"Everything else in Commet works without it. You can change this any time, here or with `commet agent on` / `commet agent off`."],sent:"Sent, only when you start a quiz or a summary: the chosen file's committed text, or a teammate's diffs.",never:"Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.",caution:"Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data.",yes:t?"Keep on":"Turn on",no:t?"Turn off":"Not now"}}let Za=null;function G_(n){Za=n}let xc=null;async function ra(){if(!Za)return!1;const n=await Za.status();return n.recorded||n.consent==="granted"?!0:H_(Za,n)}function H_(n,t){return xc??=new V_(n,t).result.finally(()=>{xc=null}),xc}class V_{constructor(t,e){this.c=t,this.result=new Promise(h=>this.done=h);const i=$_(e);this.root.setAttribute("role","dialog"),this.root.setAttribute("aria-modal","true"),this.root.setAttribute("aria-labelledby","agent-consent-title"),this.root.setAttribute("aria-describedby","agent-consent-body");const s=mn("h2",i.title);s.id="agent-consent-title";const r=mn("div",void 0,"body");r.id="agent-consent-body";const o=mn("ul");if(o.append(mn("li",i.sent),mn("li",i.never),mn("li",i.caution)),r.append(mn("p",i.paragraphs[0]),o,mn("p",i.paragraphs[1]),mn("p",i.paragraphs[2])),e.consent==="granted"&&!e.available&&e.reason){const h=ls(e.reason,e);r.append(mn("p",`${h.text} ${h.next}`,"note"))}const a=mn("button",i.yes,"yes"),l=mn("button",i.no);a.type=l.type="button",a.addEventListener("click",()=>{this.answer("granted")}),l.addEventListener("click",()=>{this.answer("declined")}),this.buttons=[a,l];const c=mn("div",void 0,"actions");c.append(a,l),this.note.setAttribute("aria-live","polite"),this.root.append(s,r,c,this.note),this.root.addEventListener("keydown",h=>this.key(h)),this.returnTo=document.activeElement,document.body.append(this.root),l.focus()}c;result;root=mn("div",void 0,"agent-consent");note=mn("p","","note");buttons;returnTo;saving=!1;done;key(t){if(t.key==="Escape"){t.preventDefault(),this.saving||this.close(!1);return}if(t.key!=="Tab")return;t.preventDefault();const e=this.buttons.indexOf(document.activeElement);this.buttons[(e+(t.shiftKey?this.buttons.length-1:1)+this.buttons.length)%this.buttons.length].focus()}async answer(t){if(!this.saving){this.saving=!0;for(const e of this.buttons)e.disabled=!0;this.note.textContent=t==="granted"?"turning on…":"saving…";try{const e=await this.c.consent(t);this.close(e.consent==="granted")}catch(e){this.saving=!1,this.note.textContent=`Couldn't save that: ${e instanceof Error?e.message.split(`
`).join(" "):"the server did not answer"}`;for(const i of this.buttons)i.disabled=!1;this.buttons[1].focus()}}}close(t){this.root.remove(),this.returnTo&&"focus"in this.returnTo&&this.returnTo.focus(),this.done(t)}}const o0={world:{space:"#0d0b16",stars:["#3b3866","#9a90e0","#fff8ff"],ocean:["#141d5c","#1d3fa6","#2b6ee0","#4ea3f7","#94dcff"],land:["#123d33","#1d7350","#38a85a","#7cd65a","#d0f56c"],cap:["#3f4590","#98a3e8","#dfe5ff","#ffffff"],cloud:["#30285a","#f2d8b8","#f2d8b8","#fffaf0"],ring:["#141d5c","#f2d8b8","#4ea3f7","#94dcff"],water:["#0f1a4e","#18378f","#2560c8","#3f92ec","#86ccff"],ice:["#5a78ac","#93b6dc","#c6e0f4","#e6f4ff","#ffffff"],crevasse:["#16234e","#24407e","#3a64b0","#6a96d6"],sand:["#6a3a1e","#a8602c","#d8944a","#f0c27a","#fff0b8"],rock:["#2e1c14","#4e3020","#7a4c30","#a4744c"],crust:["#0b0a10","#0b0a10","#17151d","#262129","#382c30"],glow:["#c9361a","#ff761a","#ffc93c"],starDisc:["#c9361a","#ff761a","#ffc93c","#fff0b8","#fffaf0"],starCorona:["#c9361a","#481a18"],ash:["#1a1719","#332e30","#565052","#827b7c"],gasA:["#5a2e1c","#9c5a30","#d89a5a","#f2cc94","#fff0d0"],gasB:["#481a18","#883422","#c25e38","#e69068","#ffc6a0"],moon:["#26262c","#4a4a54","#76767f","#a4a4ac","#d2d2d6"],sludge:["#150e0e","#22140f","#341c12","#4a2614","#643218"],toxic:["#3a1c12","#642c16","#8e421c","#b85e26","#e88a34"],fungus:["#7a4a1e","#a66a2a","#cc8e3c","#e8b45c"],spore:["#2a2022","#6a5048","#8e705e","#b49680"],moonBody:["#a8602c","#d8944a","#f0c27a","#f2d8b8"],haze:{ocean:"#86ccff",ice:"#ffffff",toxic:"#e07a48"},halo:"#30285a",depth:[{tint:"#1b1f4a",strength:0},{tint:"#1b1f4a",strength:.38},{tint:"#1b1f4a",strength:.72},{tint:"#17172f",strength:.88}]},crew:{suit:["#4185d8","#5ab9e5","#c1d9f2","#ffffff"],gear:["#293268","#464b8c","#6b74b2","#909edd"],visor:["#12173d","#29174c"],glint:"#ffffff",contributors:{coral:["#3f233c","#872a38","#cc5250","#ff6866"],mint:["#14665b","#22896e","#42bc7f","#8cff9b"],lilac:["#643499","#8c51cc","#b991f2","#a5e6ff"]}},drone:{generic:{shell:["#293268","#464b8c","#6b74b2","#909edd"],trim:["#6b74b2","#909edd","#c1d9f2","#ffffff"],accent:["#36277f","#354ab2","#4185d8","#5ab9e5"],smoke:["#909edd","#c1d9f2","#ffffff"]},claude:{shell:["#3f233c","#872a38","#cc5250","#ff965f"],trim:["#3f233c","#872a38","#cc5250","#ff6866"],accent:["#3f233c","#872a38","#cc5250","#ff965f"],smoke:["#ff965f","#ffe091","#ffffff"],trimB:["#3f233c","#872a38","#cc5250","#ff965f"],trimC:["#872a38","#cc5250","#ff965f","#ffe091"]}},ship:{hull:{shell:["#464b8c","#6b74b2","#c1d9f2","#ffffff"],trim:["#3f233c","#872a38","#d83843","#ff6866"],metal:["#293268","#464b8c","#6b74b2","#909edd"],gold:["#872a38","#cc5250","#ff965f","#ffe091"],interior:["#36277f"],flame:["#d83843","#ff965f","#ffe091","#ffffff"],lights:["#66334b","#ff6866"]},cap:{shell:["#12173d","#293268","#354ab2","#4185d8"],gold:["#872a38","#cc5250","#ff965f","#ffe091"]}},debris:{metal:["#3d3d3d","#616161","#8e8c8a","#b4b2b0"],outline:{bright:"#d83843",dim:"#872a38"},light:"#ff6866"},accent:{teal:["#004538","#007c66","#00bc9c","#00ffd5"]}};function a0(n){if(typeof n!="object"||n===null)return n;for(const t of Object.values(n))a0(t);return Object.freeze(n)}const oa=o0.world.cloud,X_={mist:[oa[1],oa[3],oa[3],oa[3]]},pt=a0({...o0,fog:X_}),vr={near:5,far:44},l0=Math.log(vr.far/vr.near),q_=vr.near*Math.exp(2*l0/3);pt.world.depth.map(n=>n.strength);const Y_=8.4,Kf={squeeze:1,shift:0};function K_(n,t=0){const e=(r,o)=>Number.isFinite(r)?r/o:0,i=Math.log(Math.max(1,e(n,Y_),e(t,q_))),s=l0/3;return{squeeze:s/(s+i),shift:i/s}}const fn=(n,t)=>[n[0]+t[0],n[1]+t[1],n[2]+t[2]],_n=(n,t)=>[n[0]-t[0],n[1]-t[1],n[2]-t[2]],Ue=(n,t)=>[n[0]*t,n[1]*t,n[2]*t],dn=(n,t)=>n[0]*t[0]+n[1]*t[1]+n[2]*t[2],ns=n=>Math.hypot(n[0],n[1],n[2]),fd=(n,t)=>[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]],go=n=>{const t=ns(n);return[n[0]/t,n[1]/t,n[2]/t]},An=(n,t,e)=>n+(t-n)*e,Xo=35,Wl=16/9,pd=.45,Tr=.05,Z_=1200,Zf=Math.PI/2-.05,Or=(n=Xo)=>Math.tan(n*Math.PI/360),Re=n=>n.fovDeg??Xo,qh=n=>Math.max(-Zf,Math.min(Zf,n));function c0(n,t){const e=ns(n);return e>1e-9?{yaw:Math.atan2(n[0],n[2]),pitch:qh(Math.asin(n[1]/e)),dist:e}:{...t,dist:0}}const J_={target:[0,0,0],yaw:0,pitch:.4,dist:20};function Bi(n,t){const e=Math.cos(t),i=[Math.sin(n)*e,Math.sin(t),Math.cos(n)*e],s=Ue(i,-1),r=[Math.cos(n),0,-Math.sin(n)];return{fwd:s,right:r,up:fd(r,s),back:i}}const us=n=>fn(n.target,Ue(Bi(n.yaw,n.pitch).back,n.dist));function j_(n){const t=c0(_n(n.position,n.target),{yaw:0,pitch:0});return{target:[...n.target],yaw:t.yaw,pitch:t.pitch,dist:t.dist>0?t.dist:1,fovDeg:n.fovDeg}}const h0=(n,t,e=Xo)=>n/(t*Or(e)),Ja={yaw:.35,pitch:28*Math.PI/180},Jf={x:.92,y:.85};function $l(n,t=[]){const e=[],i=(a,l)=>{for(const c of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])e.push(fn(a,Ue(c,l)))},s=a=>{for(let l=0;l<24;l++){const c=l/24*Math.PI*2;e.push([Math.cos(c)*a,0,Math.sin(c)*a])}};i([0,0,0],n.star.radius),n.star.moonlets.length&&s(n.star.moonlets[0].orbit);for(const a of n.planets)i(jn(a,0),Bl(a));e.push(...t);let r={target:[0,0,0],...Ja,dist:1};if(n.planets.length===0&&t.length===0)return{...r,dist:h0(n.star.radius,pd)};const o=a=>{const l=u=>e.every(d=>{const f=Ge({...a,dist:u},d);return f!==null&&Math.abs(f.x)<=Jf.x&&Math.abs(f.y)<=Jf.y});let c=0,h=Math.max(1,n.extent)*64;for(let u=0;u<48;u++){const d=(c+h)/2;l(d)?h=d:c=d}return{...a,dist:h}};for(let a=0;a<4;a++){r=o(r);const l=e.map(d=>Ge(r,d)).filter(d=>d!==null),c=d=>(Math.min(...l.map(f=>f[d]))+Math.max(...l.map(f=>f[d])))/2,h=Bi(r.yaw,r.pitch),u=Or(Re(r))*r.dist;r={...r,target:fn(r.target,fn(Ue(h.right,c("x")*u*Wl),Ue(h.up,c("y")*u)))}}return o(r)}function Q_(n,t,e=[]){const i=$l(n,e),s=ud(t),r=Math.cos(s),o=Math.sin(s),[a,l,c]=i.target;return{...i,target:[a*r+c*o,l,c*r-a*o],yaw:i.yaw+s}}function jf(n,t=$l(n)){const e=us(t);return K_(n.extent,Math.max(0,...n.planets.map(i=>ns(_n(jn(i,0),e)))))}const u0=(n,t)=>h0(t,pd,Re(n));function tb(n,t,e,i){const{yaw:s,pitch:r}=c0(i??_n(us(n),t),n);return{...n,target:[...t],yaw:s,pitch:r,dist:u0(n,e)}}function eb(n,t,e){let i=(t.yaw-n.yaw)%(Math.PI*2);return i>Math.PI&&(i-=Math.PI*2),i<-Math.PI&&(i+=Math.PI*2),{target:[An(n.target[0],t.target[0],e),An(n.target[1],t.target[1],e),An(n.target[2],t.target[2],e)],yaw:n.yaw+i*e,pitch:An(n.pitch,t.pitch,e),dist:Math.exp(An(Math.log(n.dist),Math.log(t.dist),e)),fovDeg:An(Re(n),Re(t),e)}}function Ge(n,t){const e=Bi(n.yaw,n.pitch),i=_n(t,us(n)),s=dn(i,e.fwd);if(s<=Tr)return null;const r=Or(Re(n));return{x:dn(i,e.right)/(s*r*Wl),y:dn(i,e.up)/(s*r),depth:s}}const Rn=(n,t,e=Xo)=>n/(t*Or(e));function d0(n,t){const e=Bi(n.yaw,n.pitch),i=Or(Re(n)),s=fn(e.fwd,fn(Ue(e.right,t.x*i*Wl),Ue(e.up,t.y*i)));return Ue(s,1/ns(s))}function Yh(n,t,e){const i=us(n),s=d0(n,t),r=_n(e.centre,i),o=dn(r,s);if(o<=0)return 1/0;const a=dn(r,r)/o,l=_n(fn(i,Ue(s,a)),e.centre),c=ns(l);if(a<=Tr||c>e.radius)return 1/0;if(!e.edge||c===0)return a;const h=Bi(n.yaw,n.pitch),u=Ue(r,-1/ns(r)),d=_n(h.up,Ue(u,dn(h.up,u))),f=dn(d,d)<1e-6?h.right:Ue(d,1/ns(d)),p=fd(f,u),v=Ue(p,1/ns(p));return c<=e.edge([dn(l,v)/c,dn(l,f)/c])?a:1/0}function yr(n,t,e,i=[],s=.04){const r=Or(Re(n)),o=us(n),a=d0(n,t),l=(u,d)=>{const f=_n(u.centre,o),p=dn(f,a);if(p<=Tr)return 1/0;const v=d?Math.max(u.radius,s*p*r):u.radius,m=dn(f,f)-p*p;return m>v*v?1/0:p-Math.sqrt(v*v-m)};let c=null,h=1/0;return e.forEach((u,d)=>{const f=l(u,!0);f<h&&(h=f,c=d)}),i.some(u=>(u.flat?Yh(n,t,u):l(u,!1))<h)?null:c}const f0=n=>n.needsRescan?[]:n.pieces.flatMap(t=>t.home===null?[]:[{...t,home:t.home}]),Qf=(n,t,e)=>`${n} ${n===1?t:e}`;function nb(n,t,e=0){if(n.needsRescan)return"rescan to see debris";const i=[];t>0&&i.push(`${t} past a planet's 12 (+N)`);const s=n.total-n.placed;return s>0&&i.push(`${s} with no file at HEAD`),e>0&&i.push(`${e} on no planet of this map`),n.unreadable>0&&i.push(`${n.unreadable} unreadable`),`${n.total===0?"debris: none":`debris: ${Qf(n.total,"stale branch","stale branches")}, ${Qf(n.mass,"line","lines")}`}${i.length?` (${i.join(", ")})`:""}; PRs not read`}const Qn=.6,md=8,ib=2,gd=md*ib,sb=.709,bn=12,Ds={bob:2,sway:1,flame:3,flicker:48,blink:6},xd=n=>(n%bn+bn)%bn;function vc(n,t=0){let e=Math.imul(n^2654435769,2246822507)^Math.imul(t+1663821227,3266489909);return e^=e>>>15,e=Math.imul(e,739982445),e^=e>>>12,e=Math.imul(e,695872825),e^=e>>>15,(e>>>0)/4294967296}function p0(n){const t=xd(n)/bn*Math.PI*2;return{bob:.07*Math.sin(t*Ds.bob),roll:.035*Math.sin(t*Ds.sway+.8),pitch:.02*Math.sin(t*Ds.sway+2.3)}}function rb(n,t=0){const e=xd(n),i=e/bn*Math.PI*2,s=Math.floor(e/bn*Ds.flicker)%Ds.flicker;return{len:1+.12*Math.sin(i*Ds.flame+t)+.22*(vc(s,11+t)-.5),dx:.07*(vc(s,29+t)-.5),dz:.07*(vc(s,47+t)-.5)}}const ob=(n,t)=>(xd(t)/bn*Ds.blink+n.phase)%1<.5,yc=(n,t,e,i,s,r,o=0)=>({id:n,kind:"cone",a:t,b:e,r1:i,r2:s,slot:r,k:o}),m0=(n,t,e,i,s,r,o=0,a=.02)=>({id:n,kind:"capcone",c:t,h:e,r1:i,r2:s,round:a,slot:r,k:o}),tp=(n,t,e,i,s=0)=>({id:n,kind:"sphere",c:t,r:e,slot:i,k:s}),ab=(n,t,e,i,s=0)=>({id:n,kind:"ellipsoid",c:t,r:e,slot:i,k:s}),lb=(n,t,e)=>[n*Math.sin(t),e,n*Math.cos(t)];function g0(n){const t=Math.max(0,Math.min(n,gd));return{n,drawn:t,decks:t>md?2:1,extra:Math.max(0,n-t)}}const ep={parts:[m0("crown",[0,.995,-.01],.07,.17,.215,"gold",0,.025),ab("peak",[0,.94,.17],[.17,.03,.11],"shell",.015)],bands:[{part:"crown",y0:.9,y1:.955,slot:"shell"}],windows:[],lights:[],flames:[],seats:[],rims:[],plan:g0(0),tilt:-.12},cb=.08,hb=(n,t)=>[Math.sin(n)*Math.cos(t),Math.sin(t),Math.cos(n)*Math.cos(t)],_c=(n,t,e)=>[n[0]+e*t[0],n[1]+e*t[1],n[2]+e*t[2]];function ub(n,t,e,i,s,r,o,a,l,c){const h=Math.asin(Math.max(-.95,Math.min(.95,(s-t[1])/e))),u=hb(i,h),d=Math.asin(r/e),f=Math.asin(Math.min(.98,(r+.8*o)/e)),p={c:t,n:u,angle:d,frame:f-d+o/e,frameSlot:a,hosts:["body"]},v=_c(t,u,e*Math.cos(f)),m=e*Math.sin(f),g={id:n,kind:"ring",c:v,n:u,R:m,r:o,slot:a,k:.025},_=_c(_c(t,u,e),[Math.sin(i),0,Math.cos(i)],-.31),E={p:[_[0],_[1]-l-sb,_[2]],yaw:i,captain:c};return{window:p,rim:g,seat:E,circle:{c:v,n:u,R:m+o}}}const ci={rw:.24,tube:.05,pitch:.66,above:.42,low:.17,col:.54},db=n=>Math.ceil((md*n-1)/3),fb={1:[0],2:[-.54,ci.col],3:[-.54,0,ci.col]},pb={stretch:n=>db(n)*ci.pitch-ci.above+cb,port:(n,t,e)=>{const i={rw:ci.rw,tube:ci.tube,slot:"metal"};if(n===0)return{...i,y:e.top+ci.above,yaw:0,low:ci.low};const s=Math.floor((n-1)/3),r=1+3*s,o=Math.min(3,t.drawn-r);return{...i,y:e.top+ci.above-(s+1)*ci.pitch,yaw:fb[o][n-r],low:0}},bands:n=>[{part:"body",y0:n.cy-.3,y1:n.top+.12,slot:"trim"}]},mb={R:1.28,cy:1.45,stance:1.22};function x0(n,t=pb){const e=g0(n),{R:i,cy:s,stance:r}=mb,o=s+t.stretch(e.decks),a={R:i,cy:s,top:o},l=[m0("nozzle",[0,s-i+.05,0],.24,.5,.36,"metal",0,.06),yc("body",[0,s,0],[0,o,0],i,i,"shell",0),{id:"fins",kind:"fin",n:4,yaw0:Math.PI/4,pts:[[.85,s-.15],[.6,s-.95],[1.75*r,s-1.62],[1.65*r,s-1]],t:.11,round:.06,slot:"trim",k:.03},yc("nose",[0,o+.85,0],[0,o+1.2,0],.82,.5,"shell",.2),yc("mast",[0,o+1.5,0],[0,o+1.72,0],.075,.055,"metal",.03)],c=[{c:[0,o+1.8,0],r:.15,phase:0}];l.push(tp("beacon",c[0].c,c[0].r,"trim",.02));for(let p=0;p<4;p++)l.push(tp(`foot${p}`,lb(1.72*r,Math.PI/4+p*Math.PI/2,s-1.58),.15,"metal",.04));const h=[{part:"*",y0:o+1.02,y1:o+1.62,slot:"trim"},...t.bands(a)],u=[],d=[],f=[];for(let p=0;p<e.drawn;p++){const v=t.port(p,e,a),m=ub(`port${p}`,[0,Math.min(Math.max(v.y,s),o),0],i,v.yaw,v.y,v.rw,v.tube,v.slot,v.low,p===0);l.push(m.rim),u.push(m.window),d.push(m.seat),f.push(m.circle)}return{parts:l,bands:h,windows:u,lights:c,flames:[{a:[0,s-i-.2,0],r:.4,len:.52}],seats:d,plan:e,rims:f}}const gb=16;function v0(n,t,e=gb){const i=n.needsRescan?[]:n.sessions.filter(o=>o.home!==null&&t(o.home)),r=[...i].sort((o,a)=>Date.parse(a.endedAt)-Date.parse(o.endedAt)||mi(o.key,a.key)).slice(0,Math.max(0,e));return{shown:r,hidden:i.length-r.length,unplaced:n.sessions.length-i.length,total:n.sessions.length,needsRescan:n.needsRescan,cap:e}}const aa=(n,t,e)=>`${n} ${n===1?t:e}`;function xb(n){return n.needsRescan?`rescan to place drones (${aa(n.total,"session","sessions")} not placed)`:`${aa(n.shown.length,"drone","drones")} shown, ${aa(n.hidden,"placed session","placed sessions")} hidden by the cap of ${n.cap}, ${aa(n.unplaced,"session","sessions")} could not be placed`}function qn(n,t=60){const e=n.replace(/[\p{Cc}\p{Cf}]/gu," ").trim();return e.length>t?`${e.slice(0,t-1)}…`:e}function vb(n){const t=qn(n.tool,24),e=[];return n.tool!=="claude-code"&&e.push(t),n.inferred&&e.push("inferred"),{label:e.length>0?e.join(" "):null,selectedLabel:[t,...n.inferred?["inferred"]:[]].join(" ")}}const y0=n=>({key:n.key,seed:n.seed,tool:n.tool,home:n.home,...vb(n)});function yb(n,t,e){const i=n.filter(t).slice(0,Math.max(0,e));for(const s of n)i.length<e&&!t(s)&&i.push(s);return n.filter(s=>i.includes(s))}const ti=n=>n.replace("T"," ").replace(/\.\d+Z$|Z$/,"")+" UTC";function _b(n,t){const e=[["tool",qn(n.tool)],["kind",n.kind==="subagent"?`subagent (${qn(n.agentType??"unknown type")})`:"main"],["started",ti(n.startedAt)],["ended",ti(n.endedAt)],["branch",n.branch===null?"unknown":qn(n.branch)],["model",n.model===null?"unknown":qn(n.model)]];return n.inferred&&e.push(["source","inferred"]),e.push(["home",qn(t,120)]),e}function _0(n){const t=n.needsRescan?[]:n.members,e={total:n.total,bots:n.bots,needsRescan:n.needsRescan};if(t.length===0)return{seats:[],extra:0,...e};const i=t.find(o=>o.captain)??null,s=t.filter(o=>!o.captain),r=s.slice(0,gd-1);return{seats:[i,...r],extra:s.length-r.length,...e}}const b0=n=>n?{person:n.person,seed:n.seed,captain:n.captain}:null,np=(n,t,e)=>`${n} ${n===1?t:e}`;function bb(n){if(n.needsRescan)return"rescan to see your crew";if(n.total===0)return`crew: nobody in the scan window${n.bots>0?`, ${np(n.bots,"bot or agent author","bot or agent authors")} left out`:""}`;const e=[`crew: ${n.seats.filter(i=>i!==null).length} aboard`];return n.extra>0&&e.push(`${n.extra} more not seated (shown as +${n.extra})`),n.seats[0]||e.push("captain's seat empty (none of your commits are in the scan window)"),n.bots>0&&e.push(`${np(n.bots,"bot or agent author","bot or agent authors")} left out`),e.join(", ")}const Ro=(n,t=60)=>qn(n.displayName,t)||"unnamed",ei={min:120,max:480,default:180},S0=n=>n!==void 0&&Number.isFinite(n)?Math.min(ei.max,Math.max(ei.min,Math.round(n))):ei.default,Io=n=>Math.floor(n*16/9),w0=(n,t,e,i)=>Math.max(1,Math.floor(Math.min(e/n,i/t)));function Sb(n){const t=s0(n.layout);if(!t.ok)throw new Error(`invalid layout: ${t.errors.join("; ")}`);const e=n.camera?.fovDeg;if(e!==void 0&&!(e>0&&e<180))throw new Error(`invalid camera.fovDeg ${e}: must be between 0 and 180`);let i=[];if(n.drones){const l=Jg(n.drones);if(!l.ok)throw new Error(`invalid drones: ${l.errors.join("; ")}`);if(l.value.head!==t.value.source.head)throw new Error(`drones are of ${l.value.head.slice(0,7)} but the layout of ${t.value.source.head.slice(0,7)} (different scans)`);const c=new Set(t.value.planets.map(h=>h.dirId));i=v0(l.value,h=>h==="star"||c.has(h)).shown}const s=t.value.source.head;if(n.beacons){const l=t0(n.beacons);if(!l.ok)throw new Error(`invalid beacons: ${l.errors.join("; ")}`);if(l.value.head!==s)throw new Error(`beacons are of ${l.value.head.slice(0,7)} but the layout of ${s.slice(0,7)} (different scans)`)}if(n.cochange){const l=Ug(n.cochange);if(!l.ok)throw new Error(`invalid cochange: ${l.errors.join("; ")}`);if(l.value.head!==s)throw new Error(`cochange is of ${l.value.head.slice(0,7)} but the layout of ${s.slice(0,7)} (different scans)`)}let r=null;if(n.crew){const l=Gg(n.crew);if(!l.ok)throw new Error(`invalid crew: ${l.errors.join("; ")}`);if(l.value.head!==s)throw new Error(`crew is of ${l.value.head.slice(0,7)} but the layout of ${s.slice(0,7)} (different scans)`);r=_0(l.value)}let o=[];if(n.debris){const l=Yg(n.debris);if(!l.ok)throw new Error(`invalid debris: ${l.errors.join("; ")}`);if(l.value.head!==s)throw new Error(`debris is of ${l.value.head.slice(0,7)} but the layout of ${s.slice(0,7)} (different scans)`);o=f0(l.value)}const a=n.focus?t.value.planets.findIndex(l=>l.dirId===n.focus.dirId):-1;if(n.focus&&a<0)throw new Error("invalid focus: dirId is not a planet of the layout");if(n.chain&&!n.chain.every(l=>l==="star"||t.value.planets.some(c=>c.dirId===l)))throw new Error("invalid chain: a body is not a planet of the layout");return{input:n,layout:t.value,drones:i.map(y0),seating:r,debris:o,focus:n.focus?a:null}}function wb(n,t){let e=null;async function i(s){const r=s.layout.source.head,o=s.input;await n.load(s.layout,o.fog??null,{animate:!1}),await n.setDrones(s.drones,r),await n.setCrew(s.seating?s.seating.seats.map(b0):[],s.seating?.extra??0,r),n.setDebris(s.debris,r,{animate:!1}),n.setBeacons(o.beacons??null,r),n.setCoChange(o.cochange??null,r),n.reducedMotion=o.reducedMotion??!1,n.focusFile=o.focus?.fileId??null,n.setChain(o.chain??null),n.focusSince=0;const a=t();n.showHelp=!1,n.depthFade=o.depthFade??!0,n.resize(S0(o.pixelHeight),a.w,a.h,a.dpr)}return{ready:document.fonts.ready.then(()=>{}),async load(s){const r=Sb(s);try{await i(r)}catch(o){throw e&&await i(e.checked).catch(()=>{e=null}),o}e={checked:r,pose:s.camera?j_(s.camera):n.homePose(0)}},async renderFrame(s){if(!e)throw new Error("renderFrame before load");const{checked:r,pose:o}=e;return n.draw(e_(s,r.input.reducedMotion??!1),o,r.focus)},lowResPixels(){if(!e)throw new Error("lowResPixels before load");return n.pixels()}}}const ip=n=>n.slice(0,7),Mb=n=>n instanceof ge?n.title:"something went wrong";class Eb{constructor(t){this.host=t}host;gen=0;async refresh(t){if(t===null)return;const e=++this.gen;let i;try{i=await this.host.client.beacons()}catch(s){e===this.gen&&this.host.announce(`beacons unavailable: ${Mb(s)}`);return}e===this.gen&&this.show(i,t)}ticket(){return this.gen}apply(t,e,i){i!==this.gen||e===null||this.show(t,e)&&this.gen++}show(t,e){return t.head!==e||!this.host.view.setBeacons(t,e)?(this.host.announce(`beacons not applied: they are of ${ip(t.head)} but the layout of ${ip(e)} (different scans); waiting for the next update`),!1):(this.host.changed(),!0)}}const sp=n=>n.slice(0,7),Ab=n=>n instanceof ge?n.title:"something went wrong";class Tb{constructor(t){this.host=t}host;gen=0;told=null;async refresh(t){if(t===null)return;const e=++this.gen;let i;try{i=await this.host.client.cochange()}catch(s){e===this.gen&&this.host.announce(`co-change unavailable: ${Ab(s)}`);return}if(e===this.gen){if(i.head!==t||!this.host.view.setCoChange(i,t)){this.host.announce(`co-change not applied: it is of ${sp(i.head)} but the layout of ${sp(t)} (different scans); waiting for the next update`);return}i.needsRescan&&this.told!==t&&(this.told=t,this.host.announce("co-change links need a rescan: run `commet scan`")),this.host.changed()}}}function It(n){const t=document.getElementById(n);if(!t)throw new Error(`#${n} missing from index.html`);return t}const Cb={cap:5},rp=[150,300,500],M0=n=>n>=rp[2]?2:n>=rp[1]?1:0,Rb=new Map([["ts","ts"],["tsx","ts"],["mts","ts"],["cts","ts"],["js","ts"],["jsx","ts"],["mjs","ts"],["cjs","ts"],["py","python"],["pyi","python"],["go","go"],["rs","rust"],["java","java"]]);function Ib(n){const t=n.slice(n.lastIndexOf("/")+1),e=t.lastIndexOf(".");return e<=0?null:Rb.get(t.slice(e+1))??null}const Gi=8,bc=(n,t)=>n<t?-1:n>t?1:0,Lb=n=>n.slice(n.lastIndexOf("/")+1),op=(n,t)=>n<t?`${n}\0${t}`:`${t}\0${n}`;function Sc(n,t){const e=new Map;for(const r of n)e.set(r.home,Math.max(e.get(r.home)??0,r.strengthMilli));const i=[...e.keys()].sort((r,o)=>e.get(o)-e.get(r)||bc(t(r),t(o))||bc(r,o)),s=new Map(i.map((r,o)=>[r,o]));return{rows:[...n].sort((r,o)=>s.get(r.home)-s.get(o.home)||o.strengthMilli-r.strengthMilli||o.statements-r.statements||bc(r.path,o.path))}}function Pb(n,t,e,i){const s=new Map;for(const f of e?.files??[])s.set(f.fileId,f);for(const f of t?.files??[])s.set(f.fileId,f);const r=new Map;for(const f of e?.links??[])r.set(op(f.a,f.b),f.strengthMilli);const o=(f,p,v)=>{const m=s.get(f);if(!m)return null;const g=r.get(op(n.fileId,f))??0,_=g>0?M0(g):-1,E=v?_+1:_<0?1:_===2?3:2;return{fileId:f,path:m.path,home:m.home??"star",name:Lb(m.path),strengthMilli:g,weight:E,statements:p}},a=[],l=[],c=new Set;for(const f of t?.links??[]){if(f.to===n.fileId){const p=o(f.from,f.statements,!1);p&&(a.push(p),c.add(f.from))}if(f.from===n.fileId){const p=o(f.to,f.statements,!1);p&&(l.push(p),c.add(f.to))}}const h=[];for(const f of e?.links??[]){const p=f.a===n.fileId?f.b:f.b===n.fileId?f.a:null;if(p===null||c.has(p))continue;const v=o(p,0,!0);v&&h.push(v)}const u={imports:t!==null&&!t.needsRescan,cochange:e!==null&&!e.needsRescan},d=Ib(n.path)===null?"language":u.imports?t.unread.find(f=>f.fileId===n.fileId)?.why??null:null;return{file:{...n,home:n.home??s.get(n.fileId)?.home??null},in:Sc(a,i),out:Sc(l,i),together:Sc(h,i),external:t?.external.find(f=>f.fileId===n.fileId)?.count??0,outUnknown:d,known:u}}function Db(n){const t=[];for(const e of n){const i=t[t.length-1];i&&i.home===e.home?i.rows.push(e):t.push({home:e.home,rows:[e]})}return t}const wc=n=>`${n} ${n===1?"file":"files"}`,Mc=(n,t)=>{const e=n.slice(0,t).map(i=>i.path).join(", ");return n.length>t?`${e}, and ${n.length-t} more`:e},E0={size:"over the size limit",budget:"past the scan's read budget",failed:"the read failed"};function Nb(n,t){const e=n.known.imports?n.in.rows.length===0?"imported by no file here":`imported by ${wc(n.in.rows.length)}: ${Mc(n.in.rows,t.in)}`:"what imports it is unknown",i=n.external>0?`${n.external} external ${n.external===1?"import":"imports"}`:"",s=n.outUnknown==="language"?"its imports aren't read: no pattern set for its language":n.outUnknown!==null?`its imports weren't read: ${E0[n.outUnknown]}`:n.known.imports?n.out.rows.length===0?`imports no file here${i?`; ${i}`:""}`:`imports ${wc(n.out.rows.length)}: ${Mc(n.out.rows,t.out)}${i?`; and ${i}`:""}`:"what it imports is unknown",r=n.known.cochange?n.together.rows.length===0?"changes together with no other file":`changes together with ${wc(n.together.rows.length)} it has no import with: ${Mc(n.together.rows,t.together)}`:"what changes with it is unknown";return{in:e,out:s,together:r}}function ap(n,t){for(const e of n.planets){const i=e.surface.settlements.find(s=>s.fileId===t.fileId);if(i)return{kind:"settlement",planet:e.dirId,cell:i.cell};if(e.moons.some(s=>s.fileId===t.fileId))return{kind:"moon",planet:e.dirId}}return n.star.moonlets.some(e=>e.fileId===t.fileId)?{kind:"moonlet"}:t.home&&t.home!=="star"&&n.planets.some(e=>e.dirId===t.home)?{kind:"unplaced",planet:t.home}:{kind:"star"}}const kb={lush:pt.world.land[2],ocean:pt.world.water[3],ice:pt.world.ice[2],desert:pt.world.sand[2],lava:pt.world.glow[1],toxic:pt.world.toxic[3]},Fb=pt.world.starDisc[2],Hs=["in","out","together"],Ob=n=>n instanceof ge?n.title:"something went wrong",lp=n=>n.slice(0,7),Se=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i};class Ub{constructor(t){this.host=t,this.closeButton.type="button",this.closeButton.setAttribute("aria-label","Close the connections panel"),this.closeButton.addEventListener("click",()=>this.close(!0)),this.root.addEventListener("keydown",e=>this.key(e))}host;root=It("connections");closeButton=Se("button","close");layout=null;imports=null;loadNote="";gen=0;trail=[];shown={in:Gi,out:Gi,together:Gi};at={column:"in",index:0};atStart=!0;items={in:[],out:[],together:[]};onClose;get isOpen(){return!this.root.hidden}get current(){return this.isOpen?this.trail[this.trail.length-1]??null:null}open(t){this.trail=[t],this.reset(),this.root.hidden=!1,this.render(!0),this.load()}close(t){if(!this.isOpen)return;this.root.hidden=!0,this.enterRows=!1,this.onClose?.();const e=document.activeElement;t&&(e===null||this.root.contains(e))&&this.host.release()}setLayout(t){this.layout=t,this.imports&&this.imports.head!==t.source.head&&(this.imports=null),this.isOpen&&(this.render(!1),this.load())}refresh(t){t&&(this.imports=null),this.isOpen&&(this.render(!1),t&&this.load())}async load(){const t=this.layout;if(!t||!this.isOpen||this.imports?.head===t.source.head)return;const e=++this.gen,i=()=>e!==this.gen||this.layout!==t;this.loadNote="loading the imports…",this.render(!1);let s;try{s=await this.host.client.imports()}catch(r){if(i())return;this.loadNote=`imports unavailable: ${Ob(r)}`,this.tell(this.loadNote),this.render(!1);return}if(!i()){if(s.head!==t.source.head){this.loadNote=`imports not shown: they are of ${lp(s.head)} but the map of ${lp(t.source.head)} (different scans); waiting for the next update`,this.tell(this.loadNote),this.render(!1);return}this.loadNote=s.needsRescan?"imports need a rescan: run `commet scan`":"",this.imports=s,this.render(!1)}}tell(t){this.isOpen&&this.host.announce(t)}reset(){this.shown={in:Gi,out:Gi,together:Gi},this.at={column:"in",index:0},this.atStart=!0}cochange(){const t=this.host.cochange();return t&&this.layout&&t.head===this.layout.source.head&&!t.needsRescan?t:null}connections(){const t=this.trail[this.trail.length-1];if(!t)return null;const e=this.imports&&this.layout&&this.imports.head===this.layout.source.head?this.imports:null;return Pb(t,e,this.cochange(),i=>this.host.homeName(i))}follow(t){if(!this.layout)return;const e={fileId:t.fileId,path:t.path,home:t.home};this.trail.push(e),this.reset(),this.render(!0),this.host.focus(e,ap(this.layout,e),`connections of ${t.path}`)}back(t=this.trail.length-2){if(t<0||t>=this.trail.length-1||!this.layout)return;this.trail=this.trail.slice(0,t+1);const e=this.trail[t];this.reset(),this.render(!0),this.host.focus(e,ap(this.layout,e),`back to the connections of ${e.path}`)}chip(t){const e=Se("span",void 0,"chip"),i=t===null||t==="star"?null:this.host.homeLook(t);return e.style.backgroundColor=t==="star"?Fb:i?kb[i]:pt.world.stars[0],e.setAttribute("aria-hidden","true"),e}rowEl(t,e){const i=Se("button",void 0,`row w${t.weight}`);i.type="button",i.tabIndex=-1;const s=this.host.homeName(t.home),r=e==="in"?"imports this file":e==="out"?"imported by this file":"changes together with this file, with no import",o=t.strengthMilli>0&&e!=="together"?", and changes together with it":"";i.setAttribute("aria-label",`${t.path}, on ${s}: ${r}${o}. Enter shows its connections.`);const a=Se("span",void 0,"arrow");a.setAttribute("aria-hidden","true");const l=Se("span",t.name,"name");return l.setAttribute("aria-hidden","true"),e==="in"?i.append(this.chip(t.home),l,a):i.append(a,this.chip(t.home),l),i.title=t.path,i.addEventListener("click",()=>this.follow(t)),i}columnEl(t,e,i,s){const r=Se("section",void 0,`col ${t}`);r.setAttribute("aria-label",s);const o=Se("h3",e);o.setAttribute("aria-hidden","true"),r.append(o);const a=t==="in"?i.in:t==="out"?i.out:i.together,l=a.rows.slice(0,this.shown[t]),c=[];for(const d of Db(l)){const f=Se("p",this.host.homeName(d.home),"group");f.setAttribute("aria-hidden","true"),r.append(f);for(const p of d.rows){const v=this.rowEl(p,t);c.push({item:{kind:"row",row:p},el:v}),r.append(v)}}const h=a.rows.length-l.length;if(h>0){const d=Se("button",`+${h} more`,"more");d.type="button",d.tabIndex=-1,d.setAttribute("aria-label",`${h} more not listed: show ${Math.min(h,Gi)} more`),d.addEventListener("click",()=>this.showMore(t)),c.push({item:{kind:"more",column:t,hidden:h},el:d}),r.append(d)}if(t==="out"){if(i.outUnknown!==null)r.append(Se("p",i.outUnknown==="language"?"imports not read for this language":`imports not read: ${E0[i.outUnknown]}`,"note"));else if(i.external>0){const d=Se("p",`external: ${i.external}`,"external");d.title="packages, the standard library, aliases or anything that names no single file here",r.append(d)}}const u=t==="together"?i.known.cochange:i.known.imports;return a.rows.length===0&&!(t==="out"&&(i.outUnknown!==null||i.external>0))&&r.append(Se("p",u?"none":"unknown","note")),this.items[t]=c,r}showMore(t){const e=this.shown[t];this.shown[t]+=Gi,this.at={column:t,index:e},this.atStart=!1,this.render(!0)}trailEl(){this.crumbEls=[];const t=Se("nav",void 0,"trail");return t.setAttribute("aria-label","the files you walked through"),this.trail.forEach((e,i)=>{if(i>0){const o=Se("span","›","sep");o.setAttribute("aria-hidden","true"),t.append(o)}const s=e.path.slice(e.path.lastIndexOf("/")+1);if(i===this.trail.length-1){const o=Se("span",s,"here");o.setAttribute("aria-current","location"),o.title=e.path,t.append(o);return}const r=Se("button",s,"crumb");r.type="button",r.title=e.path,r.setAttribute("aria-label",`back to ${e.path}`),r.addEventListener("click",()=>this.back(i)),this.crumbEls.push(r),t.append(r)}),t}render(t){if(!this.isOpen)return;const e=document.activeElement;this.enterRows&&e===this.closeButton&&(t=!0);const i=e===this.closeButton,s=e!==null&&!i&&this.root.contains(e)?this.crumbIndex(e):-1,r=t||e!==null&&this.root.contains(e)&&!i&&s<0,o=this.connections(),a=Se("div",void 0,"top");a.append(Se("h2","connections"),this.closeButton);const l=[a];if(this.trail.length>1?l.push(this.trailEl()):this.crumbEls=[],this.loadNote&&l.push(Se("p",this.loadNote,"note")),o){const c=Nb(o,this.shown),h=Se("div",void 0,"flow"),u=Se("section",void 0,"col file");u.setAttribute("aria-label",`the file: ${o.file.path}`);const d=Se("p",void 0,"this");d.append(this.chip(o.file.home),Se("span",o.file.path.slice(o.file.path.lastIndexOf("/")+1),"name")),u.append(Se("h3","file"),d,Se("p",o.file.path,"path")),h.append(this.columnEl("in","in",o,c.in),u,this.columnEl("out","out",o,c.out)),l.push(h,this.columnEl("together","changes together",o,c.together))}this.root.replaceChildren(...l),this.place(r),r&&(this.enterRows=Hs.every(c=>this.items[c].length===0)),!t&&(i?this.closeButton.focus({preventScroll:!0}):s>=0&&(this.crumbEls[s]??this.closeButton).focus({preventScroll:!0}))}crumbEls=[];enterRows=!1;crumbIndex(t){return this.crumbEls.indexOf(t)}place(t){let{column:e,index:i}=this.atStart?{column:"in",index:0}:this.at;this.items[e].length===0&&(e=Hs.find(o=>this.items[o].length>0)??e);const s=this.items[e];i=Math.max(0,Math.min(i,s.length-1)),this.at={column:e,index:i};for(const o of Hs)for(const a of this.items[o])a.el.tabIndex=-1;const r=s[i]?.el;r&&(r.tabIndex=0),t&&(r??this.closeButton).focus({preventScroll:!0})}moveTo(t,e){this.at={column:t,index:e},this.atStart=!1,this.place(!0)}key(t){if(t.altKey||t.ctrlKey||t.metaKey)return;if(t.key==="Escape"){t.preventDefault(),this.close(!0);return}if(t.key==="Backspace"){t.preventDefault(),this.back();return}const{column:e,index:i}=this.at,s=this.items[e];if(s.some(o=>o.el===document.activeElement)){switch(t.key){case"ArrowDown":this.moveTo(e,Math.min(i+1,s.length-1));break;case"ArrowUp":this.moveTo(e,Math.max(i-1,0));break;case"Home":this.moveTo(e,0);break;case"End":this.moveTo(e,s.length-1);break;case"ArrowRight":case"ArrowLeft":{const o=t.key==="ArrowRight"?1:-1;for(let a=Hs.indexOf(e)+o;a>=0&&a<Hs.length;a+=o){const l=Hs[a];if(this.items[l].length>0){this.moveTo(l,Math.min(i,this.items[l].length-1));break}}break}case"Enter":{const o=s[i]?.item;o?.kind==="row"?this.follow(o.row):o?.kind==="more"&&this.showMore(o.column);break}default:return}t.preventDefault()}}}const A0=700,Bb=.005,zb=.0015,Wb=.6,$b=.5,Gb=1.35,cp=n=>n*Gb,Hb=n=>{const t=Math.min(1,Math.max(0,n));return t*t*(3-2*t)};class Vb{speed=1;current;target=null;glide=null;constructor(t){this.current=t}pose(){return this.current}focused(){return this.target!==null}moving(){return this.glide!==null}settle(){this.finishGlide()}reset(t){this.current=t,this.target=null,this.glide=null}focus(t,e,i){if(this.target=t,!t){this.glide=null;return}const s=tb(this.current,t.centre,t.radius,i);if(e){this.glide=null,this.current=s;return}this.glide={from:this.current,to:s,ms:0}}track(t){if(!this.target)return!1;const e=_n(t.centre,this.target.centre),i=t.radius!==this.target.radius;this.target={centre:t.centre,radius:t.radius};const s=this.glide?this.glide.to:this.current,r=i?this.glide?u0(s,t.radius):Math.max(cp(t.radius),s.dist):s.dist;if(e[0]===0&&e[1]===0&&e[2]===0&&r===s.dist)return!1;const o={...s,target:fn(s.target,e),dist:r};return this.glide?this.glide.to=o:this.current=o,!0}step(t,e){const i=t.keys??new Set,s=t.drag??[0,0],r=t.wheel??0,o=i.size>0||s[0]!==0||s[1]!==0||r!==0;if(this.glide)if(o)this.finishGlide();else{this.glide.ms+=e;const h=this.glide.ms/A0;return this.current=eb(this.glide.from,this.glide.to,Hb(h)),h>=1&&this.finishGlide(),!0}if(!o)return!1;i.size>0&&this.target&&(this.target=null);let a=this.current;const l=Bb*this.speed,c=zb*this.speed;if(this.target)a={...a,yaw:a.yaw-s[0]*l,pitch:qh(a.pitch+s[1]*l)},a={...a,dist:Math.max(cp(this.target.radius),a.dist*Math.exp(r*c))};else{if(s[0]!==0||s[1]!==0){const p=us(a),v=a.yaw-s[0]*l,m=qh(a.pitch+s[1]*l);a={yaw:v,pitch:m,dist:a.dist,target:fn(p,Ue(Bi(v,m).fwd,a.dist))}}const h=Bi(a.yaw,a.pitch),u=Math.max($b,a.dist*Wb*this.speed)*(e/1e3);let d=Ue(h.fwd,-r*c*a.dist);const f=(p,v,m)=>{i.has(p)&&(d=fn(d,Ue(v,m)))};f("forward",h.fwd,u),f("back",h.fwd,-u),f("right",h.right,u),f("left",h.right,-u),f("up",[0,1,0],u),f("down",[0,1,0],-u),a={...a,target:fn(a.target,d)}}return this.current=a,!0}finishGlide(){this.glide&&(this.current=this.glide.to),this.glide=null}}const T0="commet.prefs",C0=1,R0=["pixel","dyslexic","plain"],Ur=n=>t=>typeof t=="string"&&n.includes(t),Gl=(n,t)=>e=>{e===t?delete document.documentElement.dataset[n]:document.documentElement.dataset[n]=e},Xb={initial:"pixel",valid:Ur(R0),apply:Gl("font","pixel")},I0=["100","150","200"],L0=["normal","wide"],qb=["normal","high"],Hl=n=>typeof n=="boolean",vd=()=>{},Yb={initial:"100",valid:Ur(I0),apply:Gl("textSize","100")},Sl=["0.5","0.75","1","1.5","2"],Kb={initial:"1",valid:Ur(Sl),apply:()=>{}},Zb={initial:"normal",valid:Ur(L0),apply:Gl("spacing","normal")},Jb={initial:"normal",valid:Ur(qb),apply:Gl("contrast","normal")},P0=["full","brief"],jb={initial:"full",valid:Ur(P0),apply:()=>{}},Qb={initial:!0,valid:n=>typeof n=="boolean",apply:()=>{}},tS={initial:null,valid:n=>n===null||Hl(n),apply:vd},eS={initial:!1,valid:Hl,apply:vd},nS={initial:!1,valid:Hl,apply:vd},iS={initial:!1,valid:Hl,apply:n=>{n?document.documentElement.dataset.clickOnly="":delete document.documentElement.dataset.clickOnly}},qo={font:Xb,cameraSpeed:Kb,textSize:Yb,spacing:Zb,contrast:Jb,summaryDetail:jb,announceChanges:Qb,reduceMotion:tS,pauseAnimation:eS,noFlashes:nS,clickOnly:iS},yd=Object.keys(qo),pr=Object.fromEntries(yd.map(n=>[n,qo[n].initial]));function D0(){try{return globalThis.localStorage??null}catch{return null}}function sS(n){let t=null;try{t=n?.getItem(T0)??null}catch{return{...pr}}let e;try{e=t===null?null:JSON.parse(t)}catch{return{...pr}}if(e===null||typeof e!="object"||Array.isArray(e)||e.v!==C0)return{...pr};const i=e,s={...pr},r=o=>{const a=i[o];qo[o].valid(a)&&(s[o]=a)};for(const o of yd)r(o);return s}function rS(n,t){if(!n)return!1;try{return n.setItem(T0,JSON.stringify({v:C0,...t})),!0}catch{return!1}}let is={...pr},N0=!0;const Kh=new Set;function k0(n){return is[n]}function Zh(n,t){const e=qo[n];if(!e.valid(t))return!1;is={...is,[n]:t},e.apply(t);const i=N0&&rS(D0(),is);for(const s of Kh)s(n,is);return i}function Vl(n){return Kh.add(n),()=>{Kh.delete(n)}}function oS(n){const t=new URLSearchParams(n).get(cy)==="1";N0=!t,is=t?{...pr}:sS(D0());for(const e of yd)qo[e].apply(is[e]);return is}const Kt={space:pt.world.space,ink:pt.world.cloud[3],dim:pt.world.stars[1],accent:pt.accent.teal[3],added:pt.world.land[3],removed:pt.world.glow[1],rule:pt.world.stars[0],dimHigh:pt.world.cloud[1]};function vi(n){return{get:()=>k0(n),set:t=>Zh(n,t),subscribe:t=>Vl((e,i)=>{e===n&&t(i[n])})}}const _r=vi("textSize"),Ec=vi("spacing"),ja=vi("contrast"),br=vi("reduceMotion"),xo=vi("pauseAnimation"),vo=vi("noFlashes");function Br(n,t=_r.get()){return t==="100"?n:Math.max(n+1,Math.round(n*Number(t)/100))}function _d(n,t=ja.get()==="high"){return t&&n===Kt.dim?Kt.dimHigh:n}let aS=0;const Ut=(n,t,e)=>{const i=document.createElement(n);return t&&(i.className=t),e!==void 0&&(i.textContent=e),i};function bd(n){const t=Ut("p","hint",n);return t.id=`settings-hint-${++aS}`,t}function Qa(n,t,e,i,s,r){const o=Ut("fieldset");o.append(Ut("legend",void 0,t));const a=Ut("div","choices"),l=i.map(c=>{const h=Ut("label"),u=Ut("input");return u.type="radio",u.name=e,u.value=String(c),h.append(u,Ut("span","name",s(c))),a.append(h),u});if(o.append(a),r){const c=bd(r);o.setAttribute("aria-describedby",c.id),o.append(c)}return n.append(o),l}function mr(n,t,e){const i=Ut("label","check"),s=Ut("input");s.type="checkbox";const r=bd(e);return s.setAttribute("aria-describedby",r.id),i.append(s,Ut("span",void 0,t)),n.append(i,r),s}const yo=[];function Sd(n){yo.push(n),yo.sort((t,e)=>t.order-e.order)}const gr=vi("cameraSpeed");function lS(n){n.speed=Number(gr.get()),gr.subscribe(t=>{n.speed=Number(t)})}const Jh=n=>`${n}×`;let tl=null,jh=null;const Ac=n=>{!tl||!jh||(tl.value=String(Math.max(0,Sl.indexOf(n))),tl.setAttribute("aria-valuetext",Jh(n)),jh.textContent=Jh(n))};Sd({order:1,build(n){const t=Ut("fieldset");t.append(Ut("legend",void 0,"Camera"));const e=Ut("label","slide"),i=Ut("input");i.type="range",i.min="0",i.max=String(Sl.length-1),i.step="1";const s=Ut("span","value"),r=bd("How far a drag turns, the wheel zooms and the fly keys go. 1× is the default; a focus glide keeps its pace.");return i.setAttribute("aria-describedby",r.id),e.append(Ut("span",void 0,"Camera and mouse speed"),i,s),t.append(e,r),tl=i,jh=s,i.addEventListener("input",()=>{const o=Sl[Number(i.value)]??"1";Ac(o),n(gr.set(o),`camera speed ${Jh(o)}`)}),Ac(gr.get()),t},sync:()=>Ac(gr.get()),reset:()=>[gr.set("1")]});const cS=["pr","branch","merged","agent"],Xl={pr:"stale PR",branch:"abandoned branch",merged:"merged, not deleted",agent:"orphaned agent branch"},hS=2,F0=1/(pd*(ei.default/2)),ks=n=>n.shape!=="light",uS=(n,t,e)=>n+(t-n)*e,dS=n=>Math.min(1,Math.max(0,Math.log10(Math.max(1,n))/4));function O0(n){if(n.shape==="box")return[n.size[0]/2,n.size[1]/2,n.size[2]/2];const t=Math.max(n.r,n.r2??n.r);return n.axis==="y"?[t,n.len/2,t]:[n.len/2,t,t]}function ql(n){const t=[1/0,1/0,1/0],e=[-1/0,-1/0,-1/0];for(const i of n.filter(ks)){const s=O0(i);for(let r=0;r<3;r++)t[r]=Math.min(t[r],i.pos[r]-s[r]),e[r]=Math.max(e[r],i.pos[r]+s[r])}return{lo:t,hi:e,size:[e[0]-t[0],e[1]-t[1],e[2]-t[2]]}}function fS(n){const{lo:t,hi:e}=ql(n),i=[0,1,2].map(s=>(t[s]+e[s])/2);return n.map(s=>({...s,pos:[s.pos[0]-i[0],s.pos[1]-i[1],s.pos[2]-i[2]]}))}const la={line:2,cell:2};function pS(n,t){const e=a=>{const l=a*t/F0;return[Math.max(0,Math.floor((l-la.line)/(la.cell+la.line))),la.line/l]},[i,s]=e(n.size[0]),[r,o]=e(n.size[1]);return[i,r,s,o]}const Qh=[.22,.36],mS={pr:[{shape:"box",size:[.36,.44,.34],pos:[0,0,0],frag:0},{shape:"box",size:[.6,.3,.05],pos:[-.46,0,0],frag:1,panel:!0},{shape:"box",size:[.6,.3,.05],pos:[.46,0,0],frag:2,panel:!0},{shape:"cyl",axis:"y",r:.07,r2:.26,len:.12,pos:[0,.26,0],frag:0},{shape:"light",pos:[-.77,.13,.03],frag:1},{shape:"light",pos:[.77,.13,.03],frag:2}],branch:[{shape:"box",size:[.14,.3,.3],pos:[-.74,0,0],frag:0},{shape:"box",size:[.84,.23,.23],pos:[-.27,0,0],frag:0},{shape:"box",size:[.1,.31,.31],pos:[.15,0,0],frag:0},{shape:"box",size:[.56,.23,.23],pos:[.45,0,0],frag:1},{shape:"light",pos:[-.83,0,0],frag:0},{shape:"light",pos:[.75,.05,0],frag:1}],merged:[{shape:"cyl",r:.21,len:.46,pos:[-.04,0,0],frag:0},{shape:"cyl",r:.11,r2:.25,len:.2,pos:[.29,0,0],frag:1},{shape:"cyl",r:.08,r2:.18,len:.12,pos:[-.33,0,0],frag:2},{shape:"light",pos:[-.41,0,0],frag:2},{shape:"light",pos:[.4,.22,0],frag:1}],agent:[{shape:"box",size:[1.36,.24,.12],pos:[-.02,0,0],frag:0},{shape:"box",size:[.18,.34,.26],pos:[-.75,0,0],frag:0},{shape:"box",size:[.4,.42,.06],pos:[-.44,.33,0],frag:0,panel:!0},{shape:"box",size:[.4,.42,.06],pos:[.44,.33,0],frag:1,panel:!0},{shape:"box",size:[.4,.42,.06],pos:[-.44,-.33,0],frag:2,panel:!0},{shape:"box",size:[.4,.42,.06],pos:[.44,-.33,0],frag:3,panel:!0},{shape:"light",pos:[-.86,.12,0],frag:0},{shape:"light",pos:[.66,-.56,.03],frag:3}]};function U0(n,t){const e=uS(Qh[0],Qh[1],dS(t));return{parts:fS(mS[n]).map(s=>s.shape==="box"&&s.panel?{...s,grid:pS(s,e)}:s),scale:e,cell:Math.max(.34,hS*1.1*F0/e),spread:1}}const B0=n=>[...new Set(n.map(t=>t.frag))].sort((t,e)=>t-e);function z0(n,t){const{lo:e,hi:i}=ql(n.filter(s=>s.frag===t&&ks(s)));return[(e[0]+i[0])/2,(e[1]+i[1])/2,(e[2]+i[2])/2]}function gS(n,t){return Math.hypot(...ql(n.filter(e=>e.frag===t&&ks(e))).size)/2}const xS=n=>{const t=O0(n);return Math.hypot(Math.abs(n.pos[0])+t[0],Math.abs(n.pos[1])+t[1],Math.abs(n.pos[2])+t[2])};function tu(n,t=0){const e=n.filter(ks);return t<=0?Math.max(...e.map(xS)):Math.max(...B0(e).map(i=>Math.hypot(...z0(e,i))+t+gS(e,i)))}const W0=.54,vS=Math.max(...cS.map(n=>tu(U0(n,1).parts,W0)))*Qh[1],yS=n=>n.shape==="box"?n.size[0]*n.size[1]*n.size[2]:Math.PI*Math.max(n.r,n.r2??n.r)**2*n.len;function _S(n){const t=new Map;for(const e of n.filter(ks))t.set(e.frag,(t.get(e.frag)??0)+yS(e));return[...t.entries()].sort((e,i)=>i[1]-e[1]||e[0]-i[0])[0][0]}const el={gap:.08,ecc:.05,band:.2},wd=(n,t,e)=>n==="star"?Math.max(t,e*Kn.reach):t;function Md(n,t){const e=n+el.gap*t;return{inner:e,outer:e+(2*el.ecc+el.band+2*vS)*t}}const me=Math.fround,bS=me(1/289),nl=n=>me(n-me(Math.floor(me(n*bS))*289)),Tc=n=>nl(me(me(me(n*34)+1)*n)),gs=[me(2/7),me(me(.5/7)-1),me(1/7)];function Ed(n,t,e){const i=(n+t+e)/3;let s=Math.floor(n+i),r=Math.floor(t+i),o=Math.floor(e+i);const a=(s+r+o)/6,l=[n-s+a,t-r+a,e-o+a],c=[l[0]>=l[1]?1:0,l[1]>=l[2]?1:0,l[2]>=l[0]?1:0],h=[1-c[0],1-c[1],1-c[2]],u=[h[2],h[0],h[1]],d=[Math.min(c[0],u[0]),Math.min(c[1],u[1]),Math.min(c[2],u[2])],f=[Math.max(c[0],u[0]),Math.max(c[1],u[1]),Math.max(c[2],u[2])],p=[[0,0,0],d,f,[1,1,1]],v=[0,1/6,1/3,.5];s=nl(s),r=nl(r),o=nl(o);let m=0;for(let g=0;g<4;g++){const _=p[g],E=v[g],w=[l[0]-_[0]+E,l[1]-_[1]+E,l[2]-_[2]+E],T=Tc(Tc(Tc(o+_[2])+r+_[1])+s+_[0]),M=me(T-me(49*Math.floor(me(me(T*gs[2])*gs[2])))),x=Math.floor(me(M*gs[2])),y=Math.floor(me(M-me(7*x)));let R=x*gs[0]+gs[1],C=y*gs[0]+gs[1];const I=1-Math.abs(R)-Math.abs(C);I<=0&&(R-=Math.floor(R)*2+1,C-=Math.floor(C)*2+1);const D=1.79284291400159-.85373472095314*(R*R+C*C+I*I);let P=Math.max(.6-(w[0]*w[0]+w[1]*w[1]+w[2]*w[2]),0);P*=P,m+=P*P*D*(R*w[0]+C*w[1]+I*w[2])}return 42*m}function hp(n,t,e){let i=0,s=.5;for(let r=0;r<4;r++)i+=s*Ed(n,t,e),n=n*2.03+11.7,t=t*2.03+11.7,e=e*2.03+11.7,s*=.5;return i/.9375*.5+.5}const In=n=>n>>>0;function SS(n,t,e){return n=In(Math.imul(n,1664525)+1013904223),t=In(Math.imul(t,1664525)+1013904223),e=In(Math.imul(e,1664525)+1013904223),n=In(n+Math.imul(t,e)),t=In(t+Math.imul(e,n)),e=In(e+Math.imul(n,t)),n=In(n^n>>>16),t=In(t^t>>>16),e=In(e^e>>>16),n=In(n+Math.imul(t,e)),t=In(t+Math.imul(e,n)),e=In(e+Math.imul(n,t)),[n,t,e]}const Cc=me(1/4294967296),wl=(n,t,e)=>{const i=SS(n+4096,t+4096,e+4096);return[me(me(i[0])*Cc),me(me(i[1])*Cc),me(me(i[2])*Cc)]};function $0(n,t,e){const i=Math.floor(n),s=Math.floor(t),r=Math.floor(e),o=n-i,a=t-s,l=e-r;let c=9,h=[0,0,0],u=[0,0,0];for(let d=-1;d<=1;d++)for(let f=-1;f<=1;f++)for(let p=-1;p<=1;p++){const v=wl(i+p,s+f,r+d),m=[p+v[0]-o,f+v[1]-a,d+v[2]-l],g=m[0]*m[0]+m[1]*m[1]+m[2]*m[2];g<c&&(c=g,h=m,u=[p,f,d])}return{r1:h,c1:u}}function wS(n,t,e){const{c1:i}=$0(n,t,e);return[Math.floor(n)+i[0],Math.floor(t)+i[1],Math.floor(e)+i[2]]}function MS(n,t,e){const i=Math.floor(n),s=Math.floor(t),r=Math.floor(e),o=n-i,a=t-s,l=e-r,{r1:c,c1:h}=$0(n,t,e);let u=9,d=h;for(let f=-2;f<=2;f++)for(let p=-2;p<=2;p++)for(let v=-2;v<=2;v++){const m=[h[0]+v,h[1]+p,h[2]+f],g=wl(i+m[0],s+m[1],r+m[2]),_=[m[0]+g[0]-o-c[0],m[1]+g[1]-a-c[1],m[2]+g[2]-l-c[2]],E=Math.hypot(_[0],_[1],_[2]);if(E*E>1e-5){const w=((c[0]+_[0]/2)*_[0]+(c[1]+_[1]/2)*_[1]+(c[2]+_[2]/2)*_[2])/E;w<u&&(u=w,d=m)}}return{edge:u,own:[i+h[0],s+h[1],r+h[2]],across:[i+d[0],s+d[1],r+d[2]]}}function ES(n,t,e){const i=wl(n[0],n[1],n[2]);return Ed(me(n[0]+i[0])*e+t[2],me(n[1]+i[1])*e+t[0],me(n[2]+i[2])*e+t[1])+(wl(n[0]+31,n[1]+31,n[2]+31)[0]-.5)*.5}const AS=(n,t,e)=>Ed(n[0]*t*.35+e[1],n[1]*t*.35+e[2],n[2]*t*.35+e[0])*.5+.5;function TS(n,t,e){const i=Math.min(1,Math.max(0,(n-t-e)/.25));return i*i*(3-2*i)}function ts(n){const t=(s,r,o)=>{let a=Math.imul(s,374761393)^Math.imul(r,668265263)^Math.imul(o,1440662683)^Math.imul(n,2246822519);return a=Math.imul(a^a>>>13,1274126177),((a^a>>>16)>>>0)/4294967296},e=s=>s*s*s*(s*(s*6-15)+10),i=(s,r,o)=>{const a=Math.floor(s),l=Math.floor(r),c=Math.floor(o),h=e(s-a),u=e(r-l),d=e(o-c);return An(An(An(t(a,l,c),t(a+1,l,c),h),An(t(a,l+1,c),t(a+1,l+1,c),h),u),An(An(t(a,l,c+1),t(a+1,l,c+1),h),An(t(a,l+1,c+1),t(a+1,l+1,c+1),h),u),d)};return(s,r,o)=>{let a=0,l=.5,c=1;for(let h=0;h<4;h++)a+=l*i(s*c+31.7*h,r*c,o*c),c*=2.03,l*=.5;return a/.9375}}function il(n){const t=[-n[2],0,n[0]],e=go(t[0]*t[0]+t[2]*t[2]<1e-10?[1,0,0]:t);return{east:e,north:go(fd(e,n))}}const up=new Map;function Fs(n){let t=up.get(n);if(!t){t=new Float64Array(3*n);for(let e=0;e<n;e++)t.set(Qg(e,n),3*e);up.set(n,t)}return t}const Rs=(n,t,e)=>n[3*t]*n[3*e]+n[3*t+1]*n[3*e+1]+n[3*t+2]*n[3*e+2],dp=new Map;function eu(n){let t=dp.get(n);if(t)return t;const e=Fs(n),i=Array.from({length:n},()=>new Set),s=r=>{for(let o=Math.ceil(Math.sqrt(4*Math.PI*n));;o*=2){const a=Math.max(0,r-o),l=Math.min(n-1,r+o),c=Array.from({length:l-a+1},(u,d)=>a+d).filter(u=>u!==r).sort((u,d)=>Rs(e,r,d)-Rs(e,r,u)||u-d).slice(0,6),h=c.length===6?Math.acos(Math.min(1,Rs(e,r,c[5]))):1/0;if(a===0&&l===n-1||h<2*o/(n-1)-1e-9)return c}};for(let r=0;r<n;r++)for(const o of s(r))i[r].add(o),i[o].add(r);return t=i.map(r=>[...r].sort((o,a)=>o-a)),dp.set(n,t),t}const fp=new Map;function G0(n){let t=fp.get(n);if(t!==void 0)return t;const e=Fs(n),i=2e4;t=0;for(let s=0;s<i;s++){const r=1-2*(s+.5)/i,o=Math.sqrt(1-r*r),a=s*2.399963229728653,l=Math.cos(a)*o,c=Math.sin(a)*o;let h=-2;for(let u=0;u<n;u++)h=Math.max(h,l*e[3*u]+r*e[3*u+1]+c*e[3*u+2]);t=Math.max(t,Math.acos(Math.min(1,h)))}return fp.set(n,t),t}const CS=1.7,RS=n=>n<=1?0:Math.ceil(CS*G0(n)*(n-1)/2)+1;function IS(n,t){const e=Fs(t),i=n.length,s=new Int32Array(t).fill(-1),r=[];n.forEach((u,d)=>{Number.isInteger(u)&&u>=0&&u<t&&s[u]===-1&&(s[u]=d,r.push(d))});const o=new Int32Array(i),a=Array.from({length:i},()=>[]);for(const u of r)o[u]=1,a[u].push(n[u]);if(r.length>0){const u=eu(t),d=[...r].sort((p,v)=>n[p]-n[v]),f=new Int32Array(i);d.forEach((p,v)=>{f[p]=Math.floor(t/r.length)+(v<t%r.length?1:0)});for(let p=!0;p;){p=!1;for(const v of d){if(o[v]>=f[v])continue;let m=-1,g=-1/0;for(const _ of a[v])for(const E of u[_]){if(s[E]!==-1)continue;const w=Rs(e,E,n[v]);(w>g||w===g&&E<m)&&(m=E,g=w)}m<0||(s[m]=v,o[v]++,a[v].push(m),p=!0)}}for(let p=!0,v=!0;p&&v;){p=!1,v=!1;for(let m=0;m<t;m++){if(s[m]!==-1)continue;let g=-1;for(const _ of u[m]){const E=s[_];E!==-1&&(g<0||o[E]<o[g]||o[E]===o[g]&&E<g)&&(g=E)}if(g<0){p=!0;continue}s[m]=g,o[g]++,a[g].push(m),v=!0}}for(let p=0;p<t;p++){if(s[p]!==-1)continue;let v=r[0];for(const m of r)Rs(e,p,n[m])>Rs(e,p,n[v])&&(v=m);s[p]=v,o[v]++,a[v].push(p)}}const l=new Int32Array(i).fill(-1);for(const u of r){if(o[u]===t){l[u]=n[u];continue}let d=0,f=0,p=0;for(const m of a[u])d+=e[3*m],f+=e[3*m+1],p+=e[3*m+2];let v=-1/0;for(const m of[...a[u]].sort((g,_)=>g-_)){const g=e[3*m]*d+e[3*m+1]*f+e[3*m+2]*p;g>v&&(v=g,l[u]=m)}}const c=G0(t),h=new Float64Array(i);for(const u of r)for(const d of a[u])h[u]=Math.max(h[u],Math.acos(Math.min(1,Math.max(-1,Rs(e,d,l[u]))))+c);return{cells:t,owner:s,anchor:l,reach:h,size:o}}const H0={clear:0,haze:1,fogged:2},Rc={clear:1,refog:2.4,pulse:.9},Lo={clear:Math.round(Rc.clear*Be),refog:Math.round(Rc.refog*Be),pulse:Math.round(Rc.pulse*Be)};function Ml(n){if(!n)return()=>2;const t=new Map(n.files.map(e=>[e.fileId,H0[e.state]]));return e=>t.get(e)??2}const _o=n=>n.start+Lo[n.kind],V0=n=>_o(n)+(n.kind==="clear"?Lo.pulse:0);function LS(n,t,e,i){if(!n||!t)return[];const s=Ml(n),r=Ml(t),o=[];for(const a of e){const l=s(a),c=r(a);c<l?o.push({fileId:a,kind:"clear",from:l,start:i}):c>l&&o.push({fileId:a,kind:"refog",from:l,start:i})}return o}function PS(n,t,e){const i=new Map;for(const s of[...n,...t])i.set(s.fileId,s);return[...i.values()].filter(s=>V0(s)>e).sort((s,r)=>s.fileId<r.fileId?-1:s.fileId>r.fileId?1:0)}function DS(n,t,e){if(!t||e>=_o(t))return{level:n,from:n,kind:0,progress:0};const i=Math.max(0,(e-t.start)/Lo[t.kind]);return{level:n,from:t.from,kind:t.kind==="clear"?1:2,progress:i}}function Ic(n){let t=2166136261;for(let e=0;e<n.length;e++)t=Math.imul(t^n.charCodeAt(e),16777619);return t^=t>>>15,t=Math.imul(t,2246822507),t^=t>>>13,(t>>>0)/4294967296}function NS(n){const t=n.cells;return{fileIds:n.settlements.map(e=>e.fileId),territory:IS(n.settlements.map(e=>e.cell),t),window:RS(t)}}const X0=n=>n.reduce((t,e)=>e.level>t?e.level:t,0),El=3;function kS(n,t,e){const{territory:i}=n,s=i.cells,r=e??new Float32Array(s*El*4),o=Fs(s),a=X0(t);for(let l=0;l<s;l++){const c=i.owner[l],h=c>=0?t[c]:null;r.set([h?h.level:a,c>=0?i.anchor[c]:l,c>=0?i.reach[c]:0,0],l*4),r.set([h?h.kind:0,h?h.progress:0,h?h.from:a,0],(s+l)*4),r.set([o[3*l],o[3*l+1],o[3*l+2],c>=0?1:0],(2*s+l)*4)}return r}function FS(n,t,e,i,s){if(i!==0)return null;let r=-1/0,o=-1,a=-1/0;for(const l of[...n.fileIds,...e]){const c=t.get(l);if(c?.kind!=="clear"||c.from!==H0.fogged)continue;r=Math.max(r,_o(c));const h=n.fileIds.indexOf(l);h>=0&&n.territory.anchor[h]>=0&&_o(c)>=a&&(a=_o(c),o=n.territory.anchor[h])}return o<0||s<r||s>=r+Lo.pulse?null:{cell:o,progress:(s-r)/Lo.pulse}}const nu=(n,t)=>({fogged:n.fogged,haze:n.haze,clear:n.clear,total:n.total,weight:t.weight,clearWeight:t.clearWeight});function Yl(n,t){const e=n?n.planets.findIndex(i=>i.dirId===t):-1;return e<0?null:nu(n.planets[e],n.mastery.planets[e])}function q0(n){return n?[...n.planets.map((e,i)=>nu(e,n.mastery.planets[i])),nu(n.star,n.mastery.star)].reduce((e,i)=>({fogged:e.fogged+i.fogged,haze:e.haze+i.haze,clear:e.clear+i.clear,total:e.total+i.total,weight:e.weight+i.weight,clearWeight:e.clearWeight+i.clearWeight}),{fogged:0,haze:0,clear:0,total:0,weight:0,clearWeight:0}):null}function OS(n){if(!n)return()=>1;const t=new Map(n.mastery.files.map(e=>[e.fileId,e.weight]));return e=>t.get(e)??1}function iu(n,t){if(!n)return[];if(t===null)return n.mastery.star.start;const e=n.planets.findIndex(i=>i.dirId===t);return e<0?[]:n.mastery.planets[e].start}class US{tickets=0;applied=0;layoutHead=null;fog=null;events=[];mismatch=!1;prior=null;held=null;change={cleared:0,refogged:0};ticket(){return++this.tickets}apply(t,e,i,s,r){if(e<=this.applied)return!1;this.applied=e,this.mismatch=t!==null&&t.head!==this.layoutHead;const o=this.mismatch?null:t,a=LS(this.fog??this.prior,o,i,s);return o?this.prior=null:this.fog&&(this.prior=this.fog),this.change={cleared:a.filter(l=>l.kind==="clear").length,refogged:a.filter(l=>l.kind==="refog").length},this.events=PS(this.events,r?a:[],s),this.fog=o,!0}setLayout(t,e){return t!==this.layoutHead&&(this.applied=0),this.layoutHead=t,this.held?.fog.head!==t&&(this.held=null),e||(this.events=[]),!this.fog||this.fog.head===t?!1:(this.prior=this.fog,this.fog=null,this.mismatch=!0,this.events=[],this.change={cleared:0,refogged:0},!0)}hold(t,e){return t===null||t.head===this.layoutHead?!1:((!this.held||e>this.held.ticket)&&(this.held={fog:t,ticket:e}),!0)}answer(t,e){const i=this.held;return this.held=null,i&&i.fog.head===this.layoutHead&&(i.ticket>e||t?.head!==this.layoutHead)?i:{fog:t,ticket:e}}prune(t){const e=this.events.filter(i=>V0(i)>t);return e.length===this.events.length?!1:(this.events=e,!0)}settle(){return this.events.length===0?!1:(this.events=[],!0)}}const bo={id:"cloud",density:.35,size:1,lift:1,float:.055,flat:.6,stretch:1},Y0={id:"thin",density:.07,size:.7,lift:.5,float:.05,flat:.4,stretch:1},BS=1500,Lc=2,di={size:.058,sizeCore:.04,sizeJitter:.01,lift:.2,liftCore:.9},Ii={edge:.35,off:.9,offJitter:.5,size:.5,sizeJitter:.25,lift:.5},zS=7,pp=3,Pc=.05,mp=28,Dc=.4,ca={amp:.6,freq:2.5},WS=1,Vs=.1,Nc=.15;function K0(n){return 1+n.float+n.size*n.flat*(.75+n.lift*.5)}function gp(n){const t=K0(n),e=n.size*Math.max(n.stretch,1),i=n.size*n.flat,s=e>i?Math.min(1,t*i/(e*e-i*i)):1;return Math.sqrt(e*e*(1-s*s)+(t+i*s)**2)}function xp(n){const t=n.size*(di.size+di.sizeCore+di.sizeJitter),e=n.lift*(di.lift+di.liftCore),i={flat:n.flat,stretch:n.stretch,float:n.float};return Math.max(gp({...i,size:t,lift:e}),gp({...i,size:t*(Ii.size+Ii.sizeJitter),lift:e*Ii.lift}))}const $S=Math.max(xp(bo),xp(Y0)),vp={0:[0,0],1:[0,1],2:[1,0]},kc=n=>Math.min(1,Math.max(0,n));function GS(n,t,e,i){const[s,r]=vp[n.level];if(n.kind===0)return{cloud:s,mist:r,teal:!1};const[o,a]=vp[n.from];let l;return n.kind===1?l=kc(o===0&&s===0?(Nc/2+i*(1-Nc)-n.progress)/Nc+.5:(t-(n.progress*(e+Vs)-Vs/2))/Vs+.5):l=1-kc((t-((1-n.progress)*(e+Vs)-Vs/2))/Vs+.5),{cloud:o*l+s*(1-l),mist:a*l+r*(1-l),teal:n.kind===1&&o>0&&l>0}}class yp{constructor(t,e,i){this.layer=i;const s=t.territory,r=s.cells,o=this.n=Math.max(r,Math.round(BS/i.size**2)),a=Fs(r),l=this.centres=Fs(o),c=(M,x)=>l[3*M]*a[3*x]+l[3*M+1]*a[3*x+1]+l[3*M+2]*a[3*x+2],h=M=>{if(o===r)return M;let x=0;for(let y=1;y<r;y++)c(M,y)>c(M,x)&&(x=y);return x};this.owner=new Int32Array(o),this.fromAnchor=new Float64Array(o),this.fade=new Float64Array(o);for(let M=0;M<o;M++){const x=this.owner[M]=r>0?s.owner[h(M)]:-1;this.fromAnchor[M]=x>=0?Math.acos(Math.min(1,Math.max(-1,c(M,s.anchor[x])))):0,this.fade[M]=Ic(`${i.id}|fade|${x>=0?t.fileIds[x]:""}|${M}`)}const u=ts(e*31+5),d=ts(e*17+9),f=Float64Array.from({length:o},(M,x)=>{const[y,R,C]=[l[3*x],l[3*x+1],l[3*x+2]];return Math.max(u(y*Lc+4,R*Lc,C*Lc),d(y*.9,R*6+2,C*.9))}),p=(M,x)=>f[M]-f[x]||M-x,v=Array.from({length:o},(M,x)=>x).sort(p),m=f[v[Math.min(o-1,Math.round(o*(1-i.density)))]];this.gap=Uint8Array.from(f,M=>M<m?1:0);const g=new Map;for(let M=0;M<o;M++){const x=g.get(this.owner[M]);x?x.push(M):g.set(this.owner[M],[M])}for(const M of g.values()){const x=[...M].sort(p).reverse(),y=M.length*bo.density*WS,R=i.id===bo.id?y:M.length*i.density;for(let C=0;C<Math.min(Math.max(1,Math.ceil(R-1e-9)),x.length);C++)this.gap[x[C]]=0;if(i.id!==bo.id)for(let C=Math.floor(y+1e-9);C<x.length;C++)this.gap[x[C]]=1}this.noiseCore=f.map(M=>Math.min(1,Math.max(0,(M-m+.012)*zS)));const _=Array.from({length:mp},(M,x)=>{const y=L=>Ic(`sky|mass|${L}|${e}|${x}`)-.5,R=1-2*(x+.5)/mp,C=Math.sqrt(1-R*R),I=x*Math.PI*(3-Math.sqrt(5));return[Math.cos(I)*C+y("x")*Dc,R+y("y")*Dc,Math.sin(I)*C+y("z")*Dc]}),E=ts(e*13+1),w=ts(e*19+2),T=ts(e*23+3);this.massCell=Int32Array.from({length:o},(M,x)=>{const[y,R,C]=[l[3*x],l[3*x+1],l[3*x+2]],I=ca.freq,L=[y+(E(y*I,R*I,C*I)-.5)*ca.amp,R+(w(y*I,R*I,C*I)-.5)*ca.amp,C+(T(y*I,R*I,C*I)-.5)*ca.amp];let D=0,P=-1/0;return _.forEach((B,H)=>{const z=(L[0]*B[0]+L[1]*B[1]+L[2]*B[2])/Math.hypot(B[0],B[1],B[2]);z>P&&(P=z,D=H)}),D}),this.clumps=Array.from({length:o},(M,x)=>{const y=et=>Ic(`${i.id}|${et}|${e}|${x}`),R=[l[3*x]+(y("x")-.5)*Pc,l[3*x+1]+(y("y")-.5)*Pc,l[3*x+2]+(y("z")-.5)*Pc],C=Math.hypot(R[0],R[1],R[2]),[I,L,D]=[R[0]/C,R[1]/C,R[2]/C],P=Math.hypot(D,I),B=P>1e-9?[D/P,0,-I/P]:[1,0,0],H=[L*B[2]-D*B[1],D*B[0]-I*B[2],I*B[1]-L*B[0]],z=[0,1,2].map(et=>({ang:y(`a${et}`)*Math.PI*2,off:y(`o${et}`),size:y(`z${et}`)}));return{dir:R,east:B,north:H,size:y("s"),count:y("n"),sats:z}})}layer;n;centres;owner;fromAnchor;fade;gap;noiseCore;massCell;clumps;covers(t,e,i){const s=t.territory;return Array.from({length:this.n},(r,o)=>{const a=this.owner[o],l=a>=0?e[a]:{level:i,from:i,kind:0,progress:0},c=GS(l,this.fromAnchor[o],a>=0?s.reach[a]:0,this.fade[o]);return this.gap[o]&&(c.cloud=0,c.mist=0),c.cloud<=0&&(c.teal=!1),c})}puffs(t,e){const i=this.layer,s=this.anchors(t),r=this.edgeDistance(t),o={flat:i.flat,stretch:i.stretch,float:i.float};for(let a=0;a<this.n;a++){const l=t[a];if(l<=0)continue;const c=this.clumps[a],h=s[a],u=Math.min(this.noiseCore[a],(r[a]-1)/pp),d=i.size*(di.size+u*di.sizeCore+c.size*di.sizeJitter)*(.4+.6*l),f=i.lift*(di.lift+u*di.liftCore)*(.7+.3*l),p=e(a);p.push({dir:c.dir,size:d,lift:f,...o,anchor:h});const v=u<Ii.edge?2+Math.floor(c.count*2):1;for(const m of c.sats.slice(0,v)){const g=d*(Ii.off+m.off*Ii.offJitter),_=Math.cos(m.ang)*g*1.4*i.stretch,E=Math.sin(m.ang)*g*.7,w=[c.dir[0]+c.east[0]*_+c.north[0]*E,c.dir[1]+c.east[1]*_+c.north[1]*E,c.dir[2]+c.east[2]*_+c.north[2]*E];p.push({dir:w,size:d*(Ii.size+m.size*Ii.sizeJitter),lift:f*Ii.lift,...o,anchor:h})}}}edgeDistance(t){const e=eu(this.n),i=pp+1,s=new Int32Array(this.n).fill(i);let r=[];for(let o=0;o<this.n;o++)t[o]<=0&&(s[o]=0,r.push(o));for(let o=1;o<i&&r.length>0;o++){const a=[];for(const l of r)for(const c of e[l])s[c]>o&&(s[c]=o,a.push(c));r=a}return s}anchors(t){const e=this.centres,i=eu(this.n),s=new Int32Array(this.n).fill(-1),r=new Array(this.n).fill(null);for(let o=0;o<this.n;o++){if(t[o]<=0||s[o]>=0)continue;const a=[],l=[o];for(s[o]=o;l.length;){const v=l.pop();a.push(v);for(const m of i[v])t[m]>0&&s[m]<0&&this.massCell[m]===this.massCell[o]&&(s[m]=o,l.push(m))}const c=[0,0,0];for(const v of a)c[0]+=e[3*v],c[1]+=e[3*v+1],c[2]+=e[3*v+2];const h=Math.hypot(c[0],c[1],c[2])||1,u=[c[0]/h,c[1]/h,c[2]/h];let d=1;for(const v of a)d=Math.min(d,u[0]*e[3*v]+u[1]*e[3*v+1]+u[2]*e[3*v+2]);const f=1+this.layer.float-Math.min(.5,Math.max(.06,Math.acos(Math.min(1,d))*1.1)),p=[u[0]*f,u[1]*f,u[2]*f];for(const v of a)r[v]=p}return r}}class HS{constructor(t,e){this.plan=t,this.seed=e,this.grids={cloud:new yp(t,e,bo),mist:new yp(t,e,Y0)}}plan;seed;grids;sites(t){return this.grids[t].n}owners(t){return this.grids[t].owner}covers(t,e){return this.grids[e].covers(this.plan,t,X0(t))}at(t){const e=this.covers(t,"cloud"),i=this.covers(t,"mist").map(c=>c.mist),s=[],r=[],o=[],a=e.map(c=>c.cloud);this.grids.cloud.puffs(a,c=>e[c].teal?r:s),this.grids.mist.puffs(i,()=>o);const l=c=>c.filter(h=>h>0).length/c.length;return{cloud:s,teal:r,mist:o,cloudCover:l(a),mistCover:l(i)}}}const Z0=2,J0=.8,j0=.35,Q0=.15,VS=.35,_p=j0+Q0,Al=.35*J0;function Os(n,t,e){if(t==="star"){const{moonlets:s,radius:r}=n.star;return{centre:[0,0,0],radius:r,reach:s.length>0?s[0].orbit+mo:r}}const i=n.planets.find(s=>s.dirId===t);return i?{centre:jn(i,e),radius:i.radius,reach:Math.max(Bl(i),i.radius*$S)}:null}function Po(n,t,e){const i=Os(n,t,e);return i?{centre:i.centre,reach:n.debrisHomes?.includes(t)?Md(wd(t,i.reach,i.radius),i.radius).outer:i.reach}:null}function su(n,t,e,i){const s=Po(n,t,i);if(!s)return null;const r=Fr((e^1540483477)>>>0),o=r(),a=r()*Math.PI*2,l=(r()*2-1)*VS,c=r(),h=s.reach+j0+Q0*c,u=o*Math.PI*2+Ni(i,Z0),d=[Math.cos(a),0,-Math.sin(a)],f=[Math.sin(a)*Math.cos(l),Math.sin(l),Math.cos(a)*Math.cos(l)],p=[0,1,2].map(v=>h*(Math.cos(u)*d[v]+Math.sin(u)*f[v]));return{centre:[s.centre[0]+p[0],s.centre[1]+p[1],s.centre[2]+p[2]],yaw:Math.atan2(p[0],p[2])}}const ha=["bottom-left","bottom-right","top-left","top-right"],He={side:8,bottom:40},bp=48,XS=.5,qS=.1;function YS(n,t,e,i,s,r){const o=Po(n,t,i);if(!o)return[];const a=fr/Z0;return[i,...Array.from({length:bp},(c,h)=>h*a/bp)].flatMap(c=>{const h=su(n,t,e,c),u=Po(n,t,c),d=Ge(s,[0,1,2].map(m=>o.centre[m]+h.centre[m]-u.centre[m]));if(!d)return[];const f=Rn(Al,d.depth,Re(s))*(r.h/2),p=r.x+(d.x+1)/2*r.w,v=r.y+(1-d.y)/2*r.h;return[{x:p-f,y:v-f,w:2*f,h:2*f}]})}const Ad=n=>Math.max(0,Math.floor(n.window.h-He.bottom-Math.max(n.topLeft,n.topRight)));function Kl(n,t,e,i){return n.planets.flatMap(s=>{const r=Ge(e,jn(s,t));if(!r)return[];const o=Rn(s.radius,r.depth,Re(e))*(i.h/2),a=i.x+(r.x+1)/2*i.w,l=i.y+(1-r.y)/2*i.h;return[{x:a-o,y:l-o,w:2*o,h:2*o}]})}function Zl(n,t){const{w:e,h:i}=t.panel,s=n.endsWith("left")?He.side:t.window.w-He.side-e,r=n.startsWith("bottom")?t.window.h-He.bottom-i:n==="top-left"?t.topLeft:t.topRight;return{x:s,y:r,w:e,h:i}}const ua=(n,t)=>Math.max(0,Math.min(n.x+n.w,t.x+t.w)-Math.max(n.x,t.x))*Math.max(0,Math.min(n.y+n.h,t.y+t.h)-Math.max(n.y,t.y));function KS(n,t){const e=Zl(n,t),i=t.track.reduce((a,l)=>l.w>0&&l.h>0?Math.max(a,ua(l,e)/(l.w*l.h)):a,0),s=ua(e,{x:0,y:0,w:t.window.w,h:t.window.h}),r=t.others.reduce((a,l)=>a+ua(e,l),e.w*e.h-s),o=t.discs.reduce((a,l)=>a+ua(e,l),0);return{worst:i,clash:r,discs:o}}const ro=n=>(n.worst>XS?2:0)+(n.clash>0?1:0),Sp=n=>2*ro(n)+(n.discs>0?1:0);function Td(n,t){const e=new Map(ha.map(l=>[l,KS(l,n)])),i=l=>e.get(l);if(t!==null&&i(t).worst===0&&i(t).clash===0)return t;const s=(l,c)=>Sp(i(l))-Sp(i(c))||i(l).worst-i(c).worst||i(l).clash-i(c).clash||i(l).discs-i(c).discs||ha.indexOf(l)-ha.indexOf(c),r=[...ha].sort(s);if(t===null)return r[0];const o=i(t),a=l=>{const c=i(l);return ro(c)<ro(o)||ro(c)===ro(o)&&c.worst+qS<=o.worst};return r.find(a)??t}const Fc={kind:"loading"},ZS="file detail is for agent sessions only",Cd=(n,t,e)=>`${n} ${n===1?t:e}`,Cr=n=>Cd(n,"edit","edits"),JS=/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]|(?! )\p{Zs}/gu;function Do(n){return n.replace(/\\/g,"\\\\").replace(JS,t=>`\\u{${t.codePointAt(0).toString(16)}}`)}function jS(n){const t=[];for(const e of[...n].sort((i,s)=>cd(i.path,s.path))){const i=e.path.lastIndexOf("/"),s=i<0?"":e.path.slice(0,i),r={name:Do(e.path.slice(i+1)),edits:Cr(e.edits)},o=t.at(-1);o&&o.raw===s?o.files.push(r):t.push({raw:s,folder:s===""?"top level":Do(`${s}/`),files:[r]})}return t.map(({folder:e,files:i})=>({folder:e,files:i}))}function QS(n){return n.otherFiles===0?null:`${Cd(n.otherFiles,"other file","other files")} not at HEAD (deleted, renamed, excluded, on another branch or in a removed worktree): ${Cr(n.otherEdits)}`}function tw(n,t){const e=Math.max(0,...n);return n.map(i=>i<=0||e===0?0:Math.max(1,Math.ceil(i*t/e)))}function ew(n){if(n.kind==="loading")return null;if(n.kind==="failed")return`session files unavailable: ${n.text}`;if(n.kind==="note")return n.text;const t=n.detail;if(t.files.length===0&&t.otherFiles===0)return"this session edited no files";const e=t.files.reduce((s,r)=>s+r.edits,0),i=[`${t.files.length} at HEAD with ${Cr(e)}`];return t.otherFiles>0&&i.push(`${Cd(t.otherFiles,"other file","other files")} with ${Cr(t.otherEdits)}`),`this session's files: ${i.join(", ")}`}function Oc(n,t){const e=Math.floor(n),i=Math.floor(e/1e3),s=o=>String(o).padStart(2,"0"),r=`${Math.floor(i/3600)}:${s(Math.floor(i%3600/60))}:${s(i%60)}`;return t?`${r}.${String(e%1e3).padStart(3,"0")}`:r}function nw(n){const t=n.buckets.reduce((l,c)=>l+c,0),e=ti(n.startedAt);if(t===0)return`no edits from ${e} to ${ti(n.endedAt)}`;if(n.spanMs===0)return t===1?`1 edit, at ${e}`:`${Cr(t)}, all at ${e}`;const i=n.buckets.length,s=(n.spanMs+1)/i,r=s<1e3,o=l=>Math.ceil(l*(n.spanMs+1)/i),a=n.buckets.flatMap((l,c)=>l>0?[`${l} in ${Oc(o(c),r)}–${Oc(o(c+1),r)}`]:[]);return`${Cr(t)} from ${e} to ${ti(n.endedAt)}, in ${i} slices of ${Oc(s,r)}: ${a.join(", ")} after the start`}const iw=864e5,wp=/^(\d{4})-(\d{2}-\d{2}) ((\d{2}:\d{2}):\d{2}) UTC$/;function sw(n){const[t,e]=[ti(n.startedAt),ti(n.endedAt)],i=wp.exec(t),s=wp.exec(e);if(!i||!s)return[t,e];const r=n.spanMs>=iw?2:i[4]===s[4]?3:4;return[`${i[r]} UTC`,`${s[r]} UTC`]}function rw(n,t,e){return n instanceof Error?{kind:"failed",text:n instanceof ge?n.title:"something went wrong"}:n.ok?n.key!==t||n.head!==e?{kind:"failed",text:"the answer was for another session or scan"}:n.needsRescan?{kind:"note",text:"rescan to see this session's files"}:{kind:"ready",detail:n}:n.error==="unknown-head"?{kind:"failed",text:"the repository was rescanned; the drones will follow the next update"}:{kind:"note",text:"no file detail for this session"}}const Uc={kind:"loading"},ow="rescan to see this crew member's planets and files",aw="a touch is one of their commits in the scan window that changed it",tx=n=>`${n} ${n===1?"touch":"touches"}`;function lw(n,t){const e=[["name",Ro(n,120)],["role",n.captain?"captain: you":"teammate"]];return e.push(["last active",t?.lastActive?ti(t.lastActive):t?.needsRescan?"rescan to see":"…"]),e}function cw(n,t){const e=n.planets.map(i=>({star:i.home==="star",name:i.home==="star"?"the star (root files)":t(i.home)??"a body not on this map",n:i.touches}));return e.sort((i,s)=>Number(s.star)-Number(i.star)||mi(i.name,s.name)),e.map(i=>({name:i.star?i.name:Do(i.name),touches:tx(i.n)}))}function hw(n){const t=[];for(const e of[...n].sort((i,s)=>cd(i.path,s.path))){const i=e.path.lastIndexOf("/"),s=i<0?"":e.path.slice(0,i),r={name:Do(e.path.slice(i+1)),edits:tx(e.touches)},o=t.at(-1);o&&o.raw===s?o.files.push(r):t.push({raw:s,folder:s===""?"top level":Do(`${s}/`),files:[r]})}return t.map(({folder:e,files:i})=>({folder:e,files:i}))}function uw(n){return n.otherFiles===0?null:`${n.otherFiles} other ${n.otherFiles===1?"path":"paths"} they changed ${n.otherFiles===1?"is":"are"} not at HEAD (deleted, or renamed where history can't follow)`}function dw(n,t){if(n.kind==="loading")return null;if(n.kind==="failed")return`crew member's files unavailable: ${n.text}`;if(n.kind==="note")return n.text;const e=n.detail;return e.planets.length===0&&e.files.length===0&&e.otherFiles===0?`${Ro(t)} touched no files in the scan window`:`showing what ${t.captain?"you":Ro(t)} touched in the scan window`}function fw(n,t,e){return n instanceof Error?{kind:"failed",text:n instanceof ge?n.title:"something went wrong"}:n.ok?n.person!==t||n.head!==e?{kind:"failed",text:"the answer was for another crew member or scan"}:n.needsRescan?{kind:"note",text:ow}:{kind:"ready",detail:n}:n.error==="unknown-head"?{kind:"failed",text:"the repository was rescanned; the crew will follow the next update"}:{kind:"note",text:"no detail for this crew member"}}const ex={kind:"idle"},pw={kind:"loading"},mw="summarise their recent work",gw="your agent is reading their recent commits… (about 30 s)",xw="sends their recent diffs to your own coding agent, never names or commit messages",vw=new Set(["cap-reached","not-sendable"]),nx={excluded:"Nothing of theirs can be sent: only excluded, binary or unreadable files changed.",secret:"Their changes hold a secret, so nothing of them is sent.","too-large":"Their changes are too large to send in one summary.",empty:"Their changes have no text to summarise."};function yw(n){if(n==="not-sendable")return{kind:"failed",text:nx.excluded,retry:!1};const t=ls(n);return{kind:"failed",text:`${t.text} ${t.next}`,retry:!vw.has(n)}}const Bc=n=>n.slice(0,7);function _w(n){const t=_y,e=`${t.covers} ${n.range.from===n.range.to?Bc(n.range.to):`${Bc(n.range.from)}…${Bc(n.range.to)}`}`,i=n.recorded?t.recorded:n.cached?t.cached:null;return[t.by,e,...i?[i]:[]].join(t.sep)}function bw(n){if(n instanceof Error)return{kind:"failed",text:n instanceof ge?n.title:"something went wrong",retry:!0};if(n.ok)return{kind:"ready",bullets:n.bullets,footer:_w(n)};switch(n.error){case"unknown-head":return{kind:"failed",text:"the repository was rescanned; summarise again after the update",retry:!0};case"not-found":return{kind:"failed",text:"no summary for this crew member",retry:!1};case"not-sendable":return{kind:"failed",text:nx[n.why],retry:!1};case"unavailable":return yw(n.reason)}}function Sw(n){return n.kind==="ready"?`summary ready: ${n.bullets.length===1?"one point":`${n.bullets.length} points`}`:n.kind==="failed"?`no summary: ${n.text}`:null}const fe=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i},Mp=n=>{const t=fe("ul");for(const e of n){const i=fe("li");i.append(fe("span",e.name,"name"),fe("span",e.touches,"n")),t.append(i)}return t};function ww(n,t){if(n.kind==="loading")return[fe("p","loading planets and files…","note")];if(n.kind!=="ready")return[fe("p",n.text,"note")];const e=n.detail,i=[],s=cw(e,t);s.length>0&&i.push(fe("h3","planets touched"),Mp(s));const r=hw(e.files);r.length>0&&i.push(fe("h3","files touched"));for(const a of r)i.push(fe("p",a.folder,"folder"),Mp(a.files.map(l=>({name:l.name,touches:l.edits}))));const o=uw(e);return o!==null&&i.push(fe("p",o,"note")),s.length===0&&r.length===0&&o===null?i.push(fe("p","no files touched in the scan window","note")):i.push(fe("p",aw,"note")),i}function Ep(n,t){const e=s=>{const r=fe("button",s,"summarise");return r.type="button",r.addEventListener("click",t),r},i=[fe("h3","AI summary")];if(n.kind==="idle")i.push(e(mw),fe("p",xw,"note"));else if(n.kind==="loading")i.push(fe("p",gw,"note"));else if(n.kind==="failed")i.push(fe("p",n.text,"note"),...n.retry?[e("try again")]:[]);else{const s=fe("ul",void 0,"bullets");for(const r of n.bullets)s.append(fe("li",r));i.push(s,fe("p",n.footer,"note"))}return i}class Mw{root=It("crew-panel");section=null;summaryBox=null;filesBox=null;rows=null;member=null;at=null;onClose=()=>{};onSummarise=()=>{};constructor(){this.root.addEventListener("keydown",t=>{t.key==="Escape"&&(t.preventDefault(),this.onClose())})}get open(){return!this.root.hidden}show(t,e=!0){this.member=t;const i=fe("h2",t.captain?"you, the captain":"crew member"),s=fe("button","close");s.type="button",s.addEventListener("click",()=>this.onClose());const r=fe("div",void 0,"top");r.append(i,s),this.rows=fe("dl"),this.fillRows(null),this.section=fe("section",void 0,"detail"),this.filesBox=fe("div",void 0,"files"),this.summaryBox=t.captain?null:fe("div",void 0,"summary"),this.summaryBox&&(this.summaryBox.tabIndex=-1,this.section.append(this.summaryBox),this.summaryBox.replaceChildren(...Ep(ex,()=>this.onSummarise()))),this.section.append(this.filesBox);const o=this.root.contains(document.activeElement);this.root.replaceChildren(r,this.rows,this.section),this.root.hidden=!1,(e||o)&&s.focus({preventScroll:!0})}showDetail(t,e){this.fillRows(t.kind==="ready"?t.detail:null,t.kind==="note"),this.filesBox?.replaceChildren(...ww(t,e))}showSummary(t){const e=this.summaryBox;if(!e)return;const i=e.contains(document.activeElement);e.replaceChildren(...Ep(t,()=>this.onSummarise())),i&&(e.querySelector("button")??e).focus({preventScroll:!0})}fillRows(t,e=!1){if(!this.rows||!this.member)return;const i=lw(this.member,t).map(([s,r])=>s==="last active"&&e?[s,"unknown"]:[s,r]);this.rows.replaceChildren(...i.flatMap(([s,r])=>[fe("dt",s),fe("dd",r)]))}get docked(){return this.at?.corner??null}size(){const t=this.root.getBoundingClientRect();return{w:t.width,h:t.height}}fit(t){const e=`${t}px`;this.root.style.maxHeight!==e&&(this.root.style.maxHeight=e)}dock(t,e){const i=t.startsWith("top")?e:0;if(this.at?.corner===t&&this.at.top===i)return;const s=t.endsWith("left"),r=t.startsWith("bottom"),o=this.root.style;o.left=s?`${He.side}px`:"auto",o.right=s?"auto":`${He.side}px`,o.bottom=r?`${He.bottom}px`:"auto",o.top=r?"auto":`${i}px`,this.at={corner:t,top:i}}hide(){this.root.hidden=!0,this.root.replaceChildren(),this.section=null,this.summaryBox=null,this.filesBox=null,this.rows=null,this.member=null;for(const t of["left","right","top","bottom","maxHeight"])this.root.style[t]="";this.at=null}}const Ew=["shell","trim","metal","gold"],ix=8,sx=9,So=2,ru=4,Fe=n=>{const t=Number(n).toFixed(5).replace(/0+$/,"").replace(/\.$/,".0");return t==="-0.0"?"0.0":t},Aw=n=>`vec2(${Fe(n[0])}, ${Fe(n[1])})`,kn=n=>`vec3(${Fe(n[0])}, ${Fe(n[1])}, ${Fe(n[2])})`,zc=n=>`vec4(${n.map(Fe).join(", ")})`,si=(n,t)=>`${n}[${t.length}](${t.join(", ")})`;function Xr(n){switch(n.kind){case"cone":return`sdRoundCone(p, ${kn(n.a)}, ${kn(n.b)}, ${Fe(n.r1)}, ${Fe(n.r2)})`;case"capcone":return`(sdCappedCone(p - ${kn(n.c)}, ${Fe(n.h)}, ${Fe(n.r1-n.round)}, ${Fe(n.r2-n.round)}) - ${Fe(n.round)})`;case"sphere":return`(length(p - ${kn(n.c)}) - ${Fe(n.r)})`;case"ellipsoid":return`sdEllipsoid(p - ${kn(n.c)}, ${kn(n.r)})`;case"ring":return`sdRing(p - ${kn(n.c)}, ${kn(n.n)}, ${Fe(n.R)}, ${Fe(n.r)})`;case"fin":return`(${Array.from({length:n.n},(e,i)=>`sdFin(p, ${Fe(n.yaw0+i*2*Math.PI/n.n)}, ${n.pts.map(Aw).join(", ")}, ${Fe(n.t)})`).reduce((e,i)=>`min(${e}, ${i})`)} - ${Fe(n.round)})`}}function Tw(n){const t=(e,i)=>[[e[0]-i[0],e[1]-i[1],e[2]-i[2]],[e[0]+i[0],e[1]+i[1],e[2]+i[2]]];switch(n.kind){case"cone":{const e=[0,1,2].map(s=>Math.min(n.a[s]-n.r1,n.b[s]-n.r2)),i=[0,1,2].map(s=>Math.max(n.a[s]+n.r1,n.b[s]+n.r2));return[e,i]}case"capcone":{const e=Math.max(n.r1,n.r2);return t(n.c,[e,n.h,e])}case"sphere":return t(n.c,[n.r,n.r,n.r]);case"ellipsoid":return t(n.c,n.r);case"ring":return t(n.c,[n.R+n.r,n.R+n.r,n.R+n.r]);case"fin":{const e=Math.max(...n.pts.map(s=>s[0]))+n.t+n.round,i=n.pts.map(s=>s[1]);return[[-e,Math.min(...i)-n.round,-e],[e,Math.max(...i)+n.round,e]]}}}function Jl(n,t=.06){const e=n.parts.map(Tw);for(const r of n.flames)e.push([[r.a[0]-r.r-.1,r.a[1]-r.len*1.3-.05,r.a[2]-r.r-.1],[r.a[0]+r.r+.1,r.a[1]+r.r,r.a[2]+r.r+.1]]);const i=[0,1,2].map(r=>Math.min(...e.map(o=>o[0][r]))-t),s=[0,1,2].map(r=>Math.max(...e.map(o=>o[1][r]))+t);return{lo:i,hi:s}}const Cw=`
  float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
    vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
    vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
    vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv); float y2 = y * y * l2; float z2 = z * z * l2;
    float k = sign(rr) * rr * rr * x2;
    if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
  }
  // Inigo Quilez's capped cone about +y: radius r1 at y = -h, r2 at y = +h.
  float sdCappedCone(vec3 p, float h, float r1, float r2) {
    vec2 q = vec2(length(p.xz), p.y);
    vec2 k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2.0 * h);
    vec2 ca = vec2(q.x - min(q.x, (q.y < 0.0) ? r1 : r2), abs(q.y) - h);
    vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
    float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
    return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
  }
  float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
  // A torus about any unit axis n: a raised window rim.
  float sdRing(vec3 p, vec3 n, float R, float r) { float a = dot(p, n); return length(vec2(length(p - n * a) - R, a)) - r; }
  float sdPoly4(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3) {
    vec2 v[4] = vec2[4](v0, v1, v2, v3);
    float d = dot(p - v[0], p - v[0]); float s = 1.0;
    for (int i = 0, j = 3; i < 4; j = i, i++) {
      vec2 e = v[j] - v[i]; vec2 w = p - v[i];
      vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
      d = min(d, dot(b, b));
      bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
      if (all(c) || all(not(c))) s *= -1.0;
    }
    return s * sqrt(d);
  }
  // A fin at yaw ang: the quad v0..v3 in its (radial, y) plane, extruded to half-thickness t.
  float sdFin(vec3 p, float ang, vec2 v0, vec2 v1, vec2 v2, vec2 v3, float t) {
    vec2 dir = vec2(sin(ang), cos(ang));
    float u = dot(p.xz, dir), w = dot(p.xz, vec2(dir.y, -dir.x));
    vec2 q = vec2(sdPoly4(vec2(u, p.y), v0, v1, v2, v3), abs(w) - t);
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0));
  }
`;function Rw(n){const{lo:t,hi:e}=Jl(n),i=n.parts,s=n.windows,r=n.bands,o=n.lights,a=n.flames;if(i.length===0)throw new Error("a ship spec needs a part");if(i.length>31)throw new Error("too many parts for a window host mask");if(a.length>So)throw new Error("too many flames");if(o.length>ru)throw new Error("too many lights");const l=i.map(p=>p.id),c=p=>{const v=l.indexOf(p);if(v<0)throw new Error(`no part ${p}`);return v};let h=`float d = ${Xr(i[0])};
`;for(const p of i.slice(1))h+=p.k>0?`    d = smin(d, ${Xr(p)}, ${Fe(p.k)});
`:`    d = min(d, ${Xr(p)});
`;let u=`float best = ${Xr(i[0])}; int part = 0; float e;
`;i.slice(1).forEach((p,v)=>{u+=`    e = ${Xr(p)}; if (e < best) { best = e; part = ${v+1}; }
`});const d=p=>String(Ew.indexOf(p)),f=p=>p.reduce((v,m)=>v|1<<c(m),0);return`
  const vec3 BMIN = ${kn(t)};
  const vec3 BMAX = ${kn(e)};
  uniform float uFlameL[${So}]; // each flame's current length (design units)
  uniform vec2 uFlameW[${So}]; // and its tip's wobble (x, z)
  uniform float uLightOn[${ru}];
  ${Cw}
  float hull(vec3 p) {
    ${h}    return d;
  }
  int partOf(vec3 p) {
    ${u}    return part;
  }
  ${a.length?`
  const vec3 FLAME_A[${a.length}] = ${si("vec3",a.map(p=>kn(p.a)))};
  const float FLAME_R[${a.length}] = ${si("float",a.map(p=>Fe(p.r)))};
  vec3 flameTip(int j) { return FLAME_A[j] + vec3(uFlameW[j].x, -uFlameL[j], uFlameW[j].y); }
  float flameField(vec3 p, out int jj) {
    float best = 1e9; jj = -1;
    for (int j = 0; j < ${a.length}; j++) { float e = sdRoundCone(p, FLAME_A[j], flameTip(j), FLAME_R[j], 0.035); if (e < best) { best = e; jj = j; } }
    return best;
  }`:`
  const vec3 FLAME_A[1] = vec3[1](vec3(0.0)); // no flame (the cap): stand-ins for the shader's flame branch
  const float FLAME_R[1] = float[1](0.0);
  vec3 flameTip(int j) { return vec3(0.0); }
  float flameField(vec3 p, out int jj) { jj = 0; return 1e9; }`}
  const int SLOT_OF[${i.length}] = ${si("int",i.map(p=>d(p.slot)))};
  ${s.length?`
  const vec4 CW_C[${s.length}] = ${si("vec4",s.map(p=>zc([...p.c,Math.cos(p.angle)])))}; // a round window on a sphere: centre, cos of its angular radius
  const vec4 CW_N[${s.length}] = ${si("vec4",s.map(p=>zc([...p.n,Math.cos(p.angle+p.frame)])))}; // its axis, cos of the rim's outer edge
  const int CW_MASK[${s.length}] = ${si("int",s.map(p=>String(f(p.hosts))))}; // the parts it may cut (never its rim)
  const int CW_SLOT[${s.length}] = ${si("int",s.map(p=>d(p.frameSlot)))};`:""}
  ${r.length?`
  const vec3 BAND[${r.length}] = ${si("vec3",r.map(p=>kn([p.part==="*"?-1:c(p.part),p.y0,p.y1])))};
  const int BAND_SLOT[${r.length}] = ${si("int",r.map(p=>d(p.slot)))};`:""}
  ${o.length?`const vec4 LIGHT[${o.length}] = ${si("vec4",o.map(p=>zc([...p.c,p.r])))};`:""}
  int paint(vec3 p, int part, out int light) {
    light = -1;
    ${o.length?`for (int i = 0; i < ${o.length}; i++) if (distance(p, LIGHT[i].xyz) < LIGHT[i].w + 0.02) { light = i; return ${sx}; }`:""}
    ${s.length?`for (int i = 0; i < ${s.length}; i++) {
      if (((CW_MASK[i] >> part) & 1) == 0) continue;
      float ca = dot(normalize(p - CW_C[i].xyz), CW_N[i].xyz);
      if (ca > CW_C[i].w) return ${ix};
      if (ca > CW_N[i].w) return CW_SLOT[i];
    }`:""}
    ${r.length?`for (int i = 0; i < ${r.length}; i++) if ((int(BAND[i].x) == part || BAND[i].x < 0.0) && p.y > BAND[i].y && p.y < BAND[i].z) return BAND_SLOT[i];`:""}
    return SLOT_OF[part];
  }
`}const da=.25,oo=Jl(x0(gd),0),Wc=Math.max(...[oo.lo[0],oo.lo[2],oo.hi[0],oo.hi[2]].map(Math.abs))*Qn,Iw=oo.lo[1]*Qn;function rx(n){const t=[-Math.cos(Ja.yaw),0,Math.sin(Ja.yaw)],i=Po(n,"star",0).reach+_p+Al+da+Wc,s=i-Wc,r=i+Wc;let o=da;for(const l of n.planets){const c=Po(n,l.dirId,0).reach+_p+Al+da,h=Math.max(0,l.orbit-r,s-l.orbit);h<c&&(o=Math.max(o,Math.sqrt(c*c-h*h)+da))}const a=.07*Qn;return{centre:[t[0]*i,o-Iw+a,t[2]*i],yaw:Ja.yaw}}function Lw(n,t){return t?ox(Us(n,0),t,0,.07):[]}function ox(n,t,e,i){const{lo:s,hi:r}=Jl(t,0),o=[];for(const a of[s[0],r[0]])for(const l of[s[1]-i,r[1]+i])for(const c of[s[2],r[2]])o.push(Tl(n,[a,l,c],e));return o}function Pw(n,t,e,i,s,r){const o=Us(n,e),a=[...ox(o,t,Bn(e)*Ui,0),o.centre].map(c=>Ge(i,c));return a.some(c=>c===null)?null:{x:(a.at(-1).x+1)/2*s,y:(1-Math.min(...a.map(c=>c.y)))/2*r}}function Dw(n,t,e){const i=t?.parts.find(d=>d.id==="body"),s=t?.parts.find(d=>d.id==="nose");if(!t||i?.kind!=="cone")return[];const r=Us(n,e),o=Bn(e)*Ui,[a,l,c]=[i.a[1],i.b[1],i.r1],h=Math.max(1,Math.ceil((l-a)/(c/2))),u=Array.from({length:h+1},(d,f)=>({centre:Tl(r,[0,a+(l-a)*f/h,0],o),radius:c*Qn}));if(s?.kind==="cone")for(const[d,f]of[[s.a,s.r1],[s.b,s.r2]])u.push({centre:Tl(r,d,o),radius:f*Qn});return u}function Us(n,t,e=rx(n)){const i=ud(t),s=Math.cos(i),r=Math.sin(i),[o,a,l]=e.centre;return{centre:[o*s+l*r,a,l*s-o*r],yaw:e.yaw+i}}function Tl(n,t,e){const i=Math.cos(n.yaw),s=Math.sin(n.yaw),r=t[0]*Qn,o=(t[1]+p0(e).bob)*Qn,a=t[2]*Qn;return[n.centre[0]+r*i+a*s,n.centre[1]+o,n.centre[2]-r*s+a*i]}function Nw(n,t){const e=Math.cos(n.yaw),i=Math.sin(n.yaw);return[t[0]*e+t[2]*i,t[1],-t[0]*i+t[2]*e]}function ou(n,t,e){return n.rims.map(i=>({centre:Tl(t,i.c,e),normal:Nw(t,i.n),radius:i.R*Qn}))}function kw(n,t,e,i,s,r){const o=rx(n),a=bn*Be/Ap;return Array.from({length:Ap},(l,c)=>i+c*a).flatMap(l=>{const c=ou(t,Us(n,l,o),Bn(l)*Ui)[e],h=c?Ge(s,c.centre):null;if(!c||!h)return[];const u=Rn(c.radius,h.depth,Re(s))*(r.h/2),d=r.x+(h.x+1)/2*r.w,f=r.y+(1-h.y)/2*r.h;return[{x:d-u,y:f-u,w:2*u,h:2*u}]})}const Ap=8,$c=n=>n.slice(0,7),Fw=n=>{if(n.hidden)return null;const t=n.getBoundingClientRect();return t.width>0&&t.height>0?{x:t.left,y:t.top,w:t.width,h:t.height}:null},fa=n=>n instanceof ge?n.title:"something went wrong";class Ow{constructor(t){this.host=t,this.panel.onClose=()=>{this.deselect(),t.release()},this.panel.onSummarise=()=>{this.summarise()}}host;panel=new Mw;line=It("crew-hud");data=null;seating=null;gen=0;note="";detail=null;detailGen=0;summaries=new Map;summaryGen=0;consenting=!1;async refresh(t){if(t===null)return;const e=++this.gen;this.dropDetail(),this.dropSummaries(t),this.selected()&&this.panel.showDetail(Uc,this.nameOf),this.data&&this.data.head!==t&&(this.data=null,this.seating=null,this.deselect());let i;try{i=await this.host.client.crew()}catch(r){i=r instanceof Error?r:new Error(String(r))}if(e!==this.gen)return;const s=this.data?.head===t?this.data:null;i instanceof Error?(this.note=`update failed: ${fa(i)}`,this.host.announce(`crew unavailable: ${fa(i)}`),await this.apply(s,t,e)):i.head!==t?(this.note=`update of ${$c(i.head)} not applied: other scan`,this.host.announce(`crew not applied: it is of ${$c(i.head)} but the layout of ${$c(t)} (different scans); waiting for the next update`),await this.apply(s,t,e)):(this.note="",await this.apply(i,t,e))}async apply(t,e,i){const s=t?_0(t):null;let r;try{r=await this.host.view.setCrew(s?s.seats.map(b0):[],s?.extra??0,e,()=>i===this.gen)}catch(l){if(i!==this.gen)return;this.host.announce(`crew not drawn: ${fa(l)}`),this.selected()&&this.panel.showDetail({kind:"failed",text:`the ship could not be drawn (${fa(l)}); this crew member's files will show after the next update`},this.nameOf);return}if(!r||i!==this.gen)return;const o=this.seating?.seats.length??0;this.data=t,this.seating=s,this.line.textContent=(s?bb(s):"crew: none loaded")+(this.note?` (${this.note})`:""),(s?.seats.length??0)!==o&&this.host.reframe();const a=this.selected();a?this.showPanel(a,!1):this.deselect(),this.host.redraw()}nameOf=t=>this.host.view.model?.planets.find(e=>e.dirId===t)?.path??null;showPanel(t,e=!0,i=e){this.host.view.selectedName=t.captain?"you":Ro(t,24),this.panel.show(t,e),this.showDetail(t,i);const s=this.data?.head,r=this.summaries.get(t.person);t.captain||this.panel.showSummary(r&&r.head===s?r.state:ex)}async summarise(){const t=this.selected(),e=this.data?.head;if(!t||t.captain||e===void 0||this.consenting||this.summaries.get(t.person)?.state.kind==="loading")return;const i=(c,h)=>{this.summaries.set(t.person,{head:e,state:c,gen:h}),this.host.view.selectedPerson===t.person&&this.panel.showSummary(c)};this.consenting=!0;let s;try{s=await this.host.ensureConsent()}catch(c){s=c instanceof Error?c:new Error(String(c))}finally{this.consenting=!1}if(this.data?.head!==e||this.host.view.selectedPerson!==t.person||!this.panel.open)return;const r=++this.summaryGen;let o;if(s instanceof Error)o=s;else if(!s)o={ok:!1,error:"unavailable",reason:"unasked"};else{i(pw,r);try{o=await this.host.client.summary(t.person,e)}catch(c){o=c instanceof Error?c:new Error(String(c))}if(this.summaries.get(t.person)?.gen!==r||this.data?.head!==e)return}const a=bw(o);i(a,r);const l=Sw(a);l!==null&&this.host.view.selectedPerson===t.person&&this.host.announce(l)}dropSummaries(t){for(const[e,i]of this.summaries)i.head!==t&&this.summaries.delete(e)}showDetail(t,e){const i=this.data?.head;if(i===void 0)return;const s=this.detail;if(s&&s.person===t.person&&s.head===i&&s.state.kind!=="failed"){this.panel.showDetail(s.state,this.nameOf),e&&this.say(s.state,t,!0);return}this.loadDetail(t,i,e)}say(t,e,i){const s=dw(t,e);s!==null&&(i||t.kind==="failed")&&this.host.announce(s)}async loadDetail(t,e,i){const s=++this.detailGen;this.detail={person:t.person,head:e,state:Uc,gen:s},this.panel.showDetail(Uc,this.nameOf);let r;try{r=await this.host.client.crewDetail(t.person,e)}catch(a){r=a instanceof Error?a:new Error(String(a))}if(s!==this.detailGen||this.host.view.selectedPerson!==t.person||this.data?.head!==e){this.detail?.gen===s&&(this.detail=null);return}const o=fw(r,t.person,e);this.detail={person:t.person,head:e,state:o,gen:s},this.panel.showDetail(o,this.nameOf),this.say(o,t,i)}pick(t,e,i,s){const r=this.host.view.pickCrewAt(t,e,i,s),o=r===null?void 0:this.seating?.seats.find(a=>a?.person===r)??void 0;return o?(this.host.view.selectedPerson=o.person,this.host.announce(o.captain?"selected you, the captain":`selected crew member ${Ro(o)}`),this.showPanel(o),this.host.redraw(),!0):!1}get aboard(){return this.seating?.seats.some(t=>t!==null)??!1}selectFirst(){const t=this.seating?.seats??[],e=t.find(i=>i?.captain)??t.find(i=>i!==null);return e?(this.host.view.selectedPerson=e.person,this.showPanel(e,!1,!1),this.host.redraw(),!0):!1}dock(t,e,i){if(!this.panel.open)return;const s=this.host.view,r=s.model,o=s.crewSpec,a=s.crewSeat(s.selectedPerson);if(!r||!o||a===null)return;const l=s.labels.canvas,c=l.getBoundingClientRect();if(c.width===0||c.height===0||l.height===0)return;const h={x:c.left,y:c.top,w:c.width,h:c.height},u={window:{w:innerWidth,h:innerHeight},topLeft:Math.round(c.top+s.infoEnd(i)*c.height/l.height+He.side),topRight:Math.round(this.host.hudBottom()+He.side)};this.panel.fit(Ad(u));const d={...u,track:kw(r,o,a,t,e,h),panel:this.panel.size(),others:this.host.others().flatMap(p=>Fw(p)??[]),discs:Kl(r,t,e,h)},f=Td(d,this.panel.docked);this.panel.dock(f,Zl(f,d).y)}selected(){const t=this.host.view.selectedPerson;return t===null?void 0:this.seating?.seats.find(e=>e?.person===t)??void 0}dropDetail(){this.detailGen++,this.detail=null}deselect(){if(this.dropDetail(),this.host.view.selectedPerson===null&&!this.panel.open)return;this.host.view.selectedPerson=null,this.host.view.selectedName="";const t=this.panel.open&&It("crew-panel").contains(document.activeElement);this.panel.hide(),t&&this.host.release(),this.host.redraw()}}const Uw={0:"intact",1:"weathered",2:"broken"},Bw=12,Tp={perLoop:8,duty:.22},En={flash:.2,fade:.5,shrink:.45,end:1.2},zw=1,Gc=2,Ww={0:0,1:.3,2:.5},$w=75*Math.PI/180,Gw=.3,Hw=625341585,Rr=Math.PI*2;function Vw(n,t){const e=[...new Set(t)].sort(Id);return e.join("\0")===(n.debrisHomes??[]).join("\0")?n:{...n,debrisHomes:e}}function Xw(n){return(n.debrisHomes??[]).flatMap(t=>{const e=Os(n,t,0);if(!e)return[];const i=Md(wd(t,e.reach,e.radius),e.radius).outer,[s,r,o]=e.centre;return[[s+i,r,o],[s-i,r,o],[s,r+i,o],[s,r-i,o],[s,r,o+i],[s,r,o-i]]})}function Rd(n,t){const e=Os(n,t,0);return e?{radius:e.radius,...Md(wd(t,e.reach,e.radius),e.radius)}:null}const Id=(n,t)=>n<t?-1:n>t?1:0,qw=n=>[...n].sort((t,e)=>e.lines-t.lines||e.ageStep-t.ageStep||Id(t.id,e.id)),Cp=n=>{const t=Math.hypot(n[0],n[1],n[2])||1;return[n[0]/t,n[1]/t,n[2]/t]},Hc=n=>{const t=n()*2-1,e=n()*Rr,i=Math.sqrt(1-t*t);return[Math.cos(e)*i,t,Math.sin(e)*i]},Vc=(n,t)=>(1+Math.floor(n()*t))*(n()<.5?-1:1);function ax(n,t){const e=U0(n.cls,n.lines),i=Fr((n.seed^Hw)>>>0),s=e.scale*t.radius,r=e.parts.filter(ks),o=e.parts.filter(w=>!ks(w)),a=n.ageStep===2,{lo:l,hi:c}=ql(r),h=[(l[0]+c[0])/2,(l[1]+c[1])/2,(l[2]+c[2])/2],u=B0(r).map(w=>{const T=z0(r,w),M=[T[0]-h[0],T[1]-h[1],T[2]-h[2]],x=Math.hypot(...M)>.001?Cp(M):Hc(i),y=Cp([x[0]+(i()-.5)*.6,x[1]+(i()-.5)*.6,x[2]+(i()-.5)*.6]),R=a?(.32+(W0-.32)*i())*e.spread:0,C={axis:Hc(i),turns:a?Vc(i,Gc):0,off:a?i():0};return{id:w,centre:T,dir:y,spread:R,spin:C,burst:{speed:(.9+.6*i())*e.spread,spin:Vc(i,Gc)}}}),d=(a?tu(r,Math.max(...u.map(w=>w.spread))):tu(r))*s,f=el.ecc*t.radius*i(),p=t.inner+d+f,v=t.outer-d-f,m={a:p+(v-p)*i(),e:f,incl:i()*$w,node:i()*Rr,peri:i()*Rr,dir:i()<Gw?-1:1,off:i()},g={axis:Hc(i),turns:Vc(i,Gc),off:i()},_=Math.floor(i()*997),E=o.map((w,T)=>({pos:w.pos,frag:w.frag,alive:n.ageStep===0||n.ageStep===1&&T<o.length-1,off:i()}));return{id:n.id,cls:n.cls,home:n.home,ageStep:n.ageStep,lines:n.lines,parts:r,scale:s,bound:d,cell:e.cell,scorch:Ww[n.ageStep],hashOff:_,orbit:m,tumble:g,frags:u,outline:n.ageStep===0?"bright":"dim",outlineFrags:a?[_S(r)]:u.map(w=>w.id),lights:E}}function lx(n,t){const e=new Map;for(const o of t)e.set(o.home,[...e.get(o.home)??[],o]);const i=[],s=new Map;let r=0;for(const o of[...e.keys()].sort(Id)){const a=e.get(o),l=Rd(n,o);if(!l){r+=a.length;continue}const c=qw(a).slice(0,Bw);i.push(...c.map(h=>ax(h,l))),a.length>c.length&&s.set(o,a.length-c.length)}return{pieces:i,overflow:s,unplaced:r}}function Ld(n,t){const e=Rr*(n.dir*zw*t+n.off),i=n.a+n.e*Math.cos(e-n.peri),s=Math.cos(e)*i,r=Math.sin(e)*i,o=-r*Math.sin(n.incl),a=r*Math.cos(n.incl),l=Math.cos(n.node),c=Math.sin(n.node);return[s*l+a*c,o,-s*c+a*l]}const Yw=(n,t)=>Ld(n.orbit,Bn(t));function Kw(n){if(n===null||n<0)return null;if(n>=En.end)return{gone:!0};const t=n<En.flash?1:n<En.fade?1-(n-En.flash)/(En.fade-En.flash):0,e=1-(1-n/En.end)**2,i=n<En.shrink?1:1-(n-En.shrink)/(En.end-En.shrink);return{gone:!1,flash:t,burst:1.1*e,spin:.6*e,scale:Math.max(0,i)}}const Zw=(n,t)=>n.alive&&((t*Tp.perLoop+n.off)%1+1)%1<Tp.duty;function Jw(n,t,e=null){const i=Ld(n.orbit,t),s=n.tumble.axis,r=Rr*(n.tumble.turns*t+n.tumble.off),[o,a,l,c]=au(s,r);return n.frags.map(h=>{const u=h.spread+(e?e.burst*h.burst.speed:0),d=[(h.centre[0]+h.dir[0]*u)*n.scale,(h.centre[1]+h.dir[1]*u)*n.scale,(h.centre[2]+h.dir[2]*u)*n.scale],f=Qw([o,a,l,c],d),p=Rr*(h.spin.turns*t+h.spin.off+(e?e.spin*h.burst.spin:0));return{frag:h.id,centre:[i[0]+f[0],i[1]+f[1],i[2]+f[2]],tumble:[s,r],spin:[h.spin.axis,p],scale:e?e.scale:1}})}function au(n,t){const e=Math.sin(t/2);return[n[0]*e,n[1]*e,n[2]*e,Math.cos(t/2)]}function jw(n,t){const[e,i,s,r]=n,[o,a,l,c]=t;return[r*o+e*c+i*l-s*a,r*a-e*l+i*c+s*o,r*l+e*a-i*o+s*c,r*c-e*o-i*a-s*l]}function Qw(n,t){const[e,i,s,r]=n,o=2*(i*t[2]-s*t[1]),a=2*(s*t[0]-e*t[2]),l=2*(e*t[1]-i*t[0]);return[t[0]+r*o+(i*l-s*a),t[1]+r*a+(s*o-e*l),t[2]+r*l+(e*a-i*o)]}const Rp={kind:"loading"},tM="copy it and run it in a terminal yourself: Commet never runs a command",qr=(n,t,e)=>`${n} ${n===1?t:e}`,Pd=(n,t=80)=>n.name===null?"a detached worktree":qn(n.name,t)||"unnamed";function eM(n,t){const e=[["branch",Pd(n)+(n.remoteOnly?" (only on the remote)":"")],["kind",Xl[n.cls]]];e.push(["age",`${qr(n.ageDays,"day","days")} since its last commit, as of HEAD (${Uw[Uy(n.ageDays)]})`]),e.push(["last commit",`${n.lastCommit.short} ${qn(n.lastCommit.subject,120)}`],["committed",ti(n.lastCommit.date)]);const i=qn(n.creator.displayName,60)||"unnamed";e.push(["created by",n.creator.captain?`you (${i})`:n.creator.agent?`${i}, an agent`:i]);for(const r of n.sessions.slice(0,3))e.push(["agent session",`${r.model===null?"model unknown":qn(r.model,40)}, ${ti(r.startedAt)} to ${ti(r.endedAt)}`]);n.sessions.length>3&&e.push(["agent session",`and ${qr(n.sessions.length-3,"more","more")}`]),e.push(["HEAD lacks",n.cls==="merged"?n.rebased?"nothing: rebased, then merged":"nothing: it is merged":`${qr(n.aheadCount,"commit","commits")}, ${qr(n.lines,"changed line","changed lines")}`]);const s=n.planets.map(r=>r==="star"?"the star (root files)":t(r)??"a body not on this map");return s.length>0&&e.push(["touches",s.join(", ")]),n.filesOutside>0&&e.push(["also",`${qr(n.filesOutside,"path","paths")} not at HEAD`]),n.worktree&&e.push(["worktree",n.worktree.prunable?"checked out in a worktree whose folder is gone":`checked out in a worktree${n.worktree.locked?" (locked)":""}`]),e}function nM(n){const t=[];return n.cleanup!==null&&t.push({label:"clean up",command:n.cleanup}),n.inspect!==null&&t.push({label:"inspect first",command:n.inspect}),t}function iM(n){if(n.kind==="loading")return null;if(n.kind==="failed")return`debris detail unavailable: ${n.text}`;if(n.kind==="note")return n.text;const t=n.detail;return`showing ${Xl[t.cls]} ${Pd(t,60)}${t.cleanup===null?", with no cleanup command":""}`}function sM(n,t,e){return n instanceof Error?{kind:"failed",text:n instanceof ge?n.title:"something went wrong"}:n.ok?n.id!==t||n.head!==e?{kind:"failed",text:"the answer was for another piece or scan"}:{kind:"ready",detail:n}:n.error==="unknown-head"?{kind:"failed",text:"the repository was rescanned; the debris will follow the next update"}:{kind:"note",text:"the scan has no such piece any more"}}const ln=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i};class rM{root=It("debris-panel");section=null;at=null;onClose=()=>{};onCopy=()=>{};constructor(){this.root.addEventListener("keydown",t=>{t.key==="Escape"&&(t.preventDefault(),this.onClose())})}get open(){return!this.root.hidden}show(t,e=!0){const i=ln("button","close");i.type="button",i.addEventListener("click",()=>this.onClose());const s=ln("div",void 0,"top");s.append(ln("h2",`debris: ${Xl[t]}`),i),this.section=ln("section",void 0,"detail");const r=this.root.contains(document.activeElement);this.root.replaceChildren(s,this.section),this.root.hidden=!1,(e||r)&&i.focus({preventScroll:!0})}showDetail(t,e){if(!this.section)return;if(t.kind==="loading"){this.section.replaceChildren(ln("p","loading…","note"));return}if(t.kind!=="ready"){this.section.replaceChildren(ln("p",t.text,"note"));return}const i=t.detail,s=ln("dl");s.append(...eM(i,e).flatMap(([a,l])=>[ln("dt",a),ln("dd",l)]));const r=[s];i.warning!==null&&r.push(ln("p",i.warning,"warning"));const o=nM(i);o.length===0&&r.push(ln("p","no command is shown for it","note"));for(const a of o)r.push(this.commandRow(a.label,a.command));o.length>0&&r.push(ln("p",tM,"note")),this.section.replaceChildren(...r)}commandRow(t,e){const i=ln("div",void 0,"command"),s=ln("code",e),r=ln("button","copy");return r.type="button",r.setAttribute("aria-label",`copy the ${t} command`),r.addEventListener("click",()=>{const o=()=>{const l=document.createRange();l.selectNodeContents(s);const c=getSelection();c?.removeAllRanges(),c?.addRange(l),this.onCopy(t,"selected")},a=navigator.clipboard;if(!a){o();return}a.writeText(e).then(()=>{r.textContent="copied",this.onCopy(t,"copied")},o)}),i.append(ln("span",t,"label"),s,r),i}get docked(){return this.at?.corner??null}size(){const t=this.root.getBoundingClientRect();return{w:t.width,h:t.height}}fit(t){const e=`${t}px`;this.root.style.maxHeight!==e&&(this.root.style.maxHeight=e)}dock(t,e){const i=t.startsWith("top")?e:0;if(this.at?.corner===t&&this.at.top===i)return;const s=t.endsWith("left"),r=t.startsWith("bottom"),o=this.root.style;o.left=s?`${He.side}px`:"auto",o.right=s?"auto":`${He.side}px`,o.bottom=r?`${He.bottom}px`:"auto",o.top=r?"auto":`${i}px`,this.at={corner:t,top:i}}hide(){this.root.hidden=!0,this.root.replaceChildren(),this.section=null;for(const t of["left","right","top","bottom","maxHeight"])this.root.style[t]="";this.at=null}}const Xc={A:[".#.","#.#","###","#.#","#.#"],B:["##.","#.#","##.","#.#","##."],C:[".##","#..","#..","#..",".##"],D:["##.","#.#","#.#","#.#","##."],E:["###","#..","##.","#..","###"],F:["###","#..","##.","#..","#.."],G:[".##","#..","#.#","#.#",".##"],H:["#.#","#.#","###","#.#","#.#"],I:["###",".#.",".#.",".#.","###"],J:["..#","..#","..#","#.#",".#."],K:["#.#","#.#","##.","#.#","#.#"],L:["#..","#..","#..","#..","###"],M:["#...#","##.##","#.#.#","#...#","#...#"],N:["#..#","##.#","#.##","#..#","#..#"],O:[".#.","#.#","#.#","#.#",".#."],P:["##.","#.#","##.","#..","#.."],Q:[".#.","#.#","#.#","##.",".##"],R:["##.","#.#","##.","#.#","#.#"],S:[".##","#..",".#.","..#","##."],T:["###",".#.",".#.",".#.",".#."],U:["#.#","#.#","#.#","#.#","###"],V:["#.#","#.#","#.#","#.#",".#."],W:["#...#","#...#","#.#.#","##.##","#...#"],X:["#.#","#.#",".#.","#.#","#.#"],Y:["#.#","#.#",".#.",".#.",".#."],Z:["###","..#",".#.","#..","###"],a:["...",".##","#.#","#.#",".##","..."],b:["#..","##.","#.#","#.#","##.","..."],c:["...",".##","#..","#..",".##","..."],d:["..#",".##","#.#","#.#",".##","..."],e:["...",".#.","###","#..",".##","..."],f:["..#",".#.","###",".#.",".#.","..."],g:["...",".##","#.#",".##","..#","##."],h:["#..","##.","#.#","#.#","#.#","..."],i:["#",".","#","#","#","."],j:[".#","..",".#",".#",".#","#."],k:["#..","#.#","##.","##.","#.#","..."],l:["#.","#.","#.","#.",".#",".."],m:[".....","##.#.","#.#.#","#.#.#","#.#.#","....."],n:["...","##.","#.#","#.#","#.#","..."],o:["...",".#.","#.#","#.#",".#.","..."],p:["...","##.","#.#","#.#","##.","#.."],q:["...",".##","#.#","#.#",".##","..#"],r:["...","#.#","##.","#..","#..","..."],s:["...",".##","#..","..#","##.","..."],t:[".#.","###",".#.",".#.","..#","..."],u:["...","#.#","#.#","#.#",".##","..."],v:["...","#.#","#.#","#.#",".#.","..."],w:[".....","#...#","#.#.#","#.#.#",".#.#.","....."],x:["...","#.#",".#.",".#.","#.#","..."],y:["...","#.#","#.#",".##","..#","##."],z:["...","###",".#.","#..","###","..."],0:["###","#.#","#.#","#.#","###"],1:[".#.","##.",".#.",".#.","###"],2:["##.","..#",".#.","#..","###"],3:["##.","..#",".#.","..#","##."],4:["#.#","#.#","###","..#","..#"],5:["###","#..","##.","..#","##."],6:[".##","#..","###","#.#","###"],7:["###","..#",".#.",".#.",".#."],8:["###","#.#","###","#.#","###"],9:["###","#.#","###","..#","##."]," ":["..","..","..","..",".."],".":[".",".",".",".","#"],",":[".",".",".",".","#","#"],":":[".","#",".","#","."],";":[".","#",".",".","#","#"],"/":["..#","..#",".#.","#..","#.."],"\\":["#..","#..",".#.","..#","..#"],"-":["...","...","###","...","..."],_:["...","...","...","...","###"],"+":["...",".#.","###",".#.","..."],"=":["...","###","...","###","..."],"#":[".#.#.","#####",".#.#.","#####",".#.#."],"@":[".###.","#.#.#","#.###","#....",".###."],"·":[".",".","#",".","."],"…":[".....",".....",".....",".....","#.#.#"],"×":["...","#.#",".#.","#.#","..."],"%":["#.#","..#",".#.","#..","#.#"],"?":["##.","..#",".#.","...",".#."],"!":["#","#","#",".","#"],">":["#..",".#.","..#",".#.","#.."],"<":["..#",".#.","#..",".#.","..#"],"[":["##","#.","#.","#.","##"],"]":["##",".#",".#",".#","##"],"(":[".#","#.","#.","#.",".#"],")":["#.",".#",".#",".#","#."],"{":[".##",".#.","#..",".#.",".##"],"}":["##.",".#.","..#",".#.","##."],"'":["#","#",".",".","."],'"':["#.#","#.#","...","...","..."],"*":["...","#.#",".#.","#.#","..."],"&":[".#.","#.#",".#.","#.#",".##"],"~":["....",".#.#","#.#.","....","...."],$:[".##","##.",".#.",".##","##."],"^":[".#.","#.#","...","...","..."],"|":["#","#","#","#","#"],"`":["#.",".#","..","..",".."]},Ws=6,lu=1,oM="?";function cx(n){return Xc[n]??Xc[n.normalize("NFD").replace(/\p{M}/gu,"")]??Xc[oM]}const as=n=>Math.max(0,[...n].reduce((t,e)=>t+cx(e)[0].length+lu,-lu));function hx(n){const t=[...n].map(cx),e=as(n),i=Ws,s=new Uint8Array(e*i);let r=0;for(const o of t)o.forEach((a,l)=>{for(let c=0;c<a.length;c++)a[c]==="#"&&(s[l*e+r+c]=1)}),r+=o[0].length+lu;return{w:e,h:i,bits:s}}const aM=Math.ceil(En.end*Be),ux=(n,t)=>n.filter(e=>t<e.start+aM);function lM(n,t,e,i,s){const r=new Set(e.map(h=>h.id)),o=new Set(lx(n,t).pieces.map(h=>h.id)),a=ux(i,s).filter(h=>!r.has(h.item.id)),l=new Set(a.map(h=>h.item.id)),c=t.filter(h=>o.has(h.id)&&!r.has(h.id)&&!l.has(h.id)).map(h=>({item:h,start:s}));return[...a,...c]}function cM(n,t,e){const i=lx(n,t),s=i.pieces.map(r=>({piece:r,sweep:null}));for(const r of e){const o=Rd(n,r.item.home);o&&s.push({piece:ax(r.item,o),sweep:r.start})}return{entries:s,plan:i}}const hM=.015,uM=24,dM=8;class fM{items=[];head=null;sweeps=[];plan=null;selected=null;selectedName="";itemsFor(t){return t!==null&&t===this.head?this.items:[]}set(t,e,i,s,r,o){if(t&&s!==e)return!1;const a=t?this.itemsFor(s):[];return this.sweeps=t&&o?lM(t.model,a,i,this.sweeps,r):[],this.items=i,this.head=s,t&&this.attach(t,s),this.selected!==null&&!i.some(l=>l.id===this.selected)&&this.deselect(),!0}attach(t,e){this.head!==e&&(this.sweeps=[]),this.plan=this.give(t,e)}stage(t,e){const{items:i,head:s,sweeps:r}=this,o=this.give(t,e);return()=>{if(this.items!==i||this.head!==s||this.sweeps!==r){this.attach(t,e);return}this.head!==e&&(this.sweeps=[]),this.plan=o}}give(t,e){const{entries:i,plan:s}=cM(t.model,this.itemsFor(e),this.head===e?this.sweeps:[]);return t.setDebris(i),s}prepare(t,e,i){const s=t.model,r=ux(this.sweeps,i);return r.length!==this.sweeps.length&&(this.sweeps=r,this.attach(t,e)),t.debrisSelected=this.selected,t.model!==s}settle(t,e){this.sweeps.length!==0&&(this.sweeps=[],t&&e!==null&&this.attach(t,e))}deselect(){this.selected=null,this.selectedName=""}pickAt(t,e,i,s,r){const o=t.debris.spheres(t.model,s),a=o.flatMap((c,h)=>c?[h]:[]),l=yr(e,i,a.map(c=>o[c]),r,hM);return l===null?null:t.debris.entries[a[l]].piece.id}labels(t,e,i,s,r,o){const a=[];if(this.selected!==null&&this.selectedName){const c=t.debris.entries.findIndex(d=>d.piece.id===this.selected&&d.sweep===null),h=c<0?null:t.debris.spheres(t.model,e)[c],u=h?Ge(i,h.centre):null;if(h&&u){const d=Rn(h.radius,u.depth,Re(i))*(r/2);a.push({text:this.selectedName,x:(u.x+1)/2*s,y:(1-u.y)/2*r+d+2*o,align:"centre",colour:Kt.accent})}}const l=[...this.plan?.overflow??new Map].flatMap(([c,h])=>{const u=Rd(t.model,c),d=Os(t.model,c,e)?.centre;if(!u||!d)return[];const f=Ge(i,d);if(!f)return[];const p=Rn(u.outer,f.depth,Re(i))*(r/2),v=Rn(u.radius,f.depth,Re(i))*(r/2),m=(f.x+1)/2*s,g=(1-f.y)/2*r,_=`+${h} debris`,E=as(_)*o,w=m+v+4*o,T=w+E<=s-2*o?w:m-v-4*o-E;return 2*p/o<uM||T<2*o||g<0||g>r?[]:[{depth:f.depth,label:{text:_,x:T,y:g-Ws*o/2,align:"left",colour:Kt.ink}}]});return l.sort((c,h)=>c.depth-h.depth),a.push(...l.slice(0,dM).map(c=>c.label)),a}}const Ip=24;function pM(n,t,e,i,s){const r=Os(n,t.home,e);return r?[e,...Array.from({length:Ip},(o,a)=>e+a*fr/Ip)].flatMap(o=>{const a=Yw(t,o),l=Ge(i,[r.centre[0]+a[0],r.centre[1]+a[1],r.centre[2]+a[2]]);if(!l)return[];const c=Rn(t.bound,l.depth,Re(i))*(s.h/2),h=s.x+(l.x+1)/2*s.w,u=s.y+(1-l.y)/2*s.h;return[{x:h-c,y:u-c,w:2*c,h:2*c}]}):[]}const qc=n=>n.slice(0,7),mM=n=>{if(n.hidden)return null;const t=n.getBoundingClientRect();return t.width>0&&t.height>0?{x:t.left,y:t.top,w:t.width,h:t.height}:null},Lp=n=>n instanceof ge?n.title:"something went wrong";class gM{constructor(t){this.host=t,this.panel.onClose=()=>{this.deselect(),t.release()},this.panel.onCopy=(e,i)=>t.announce(i==="copied"?`${e} command copied: run it in a terminal yourself`:`the browser can't copy here: the ${e} command is selected, copy it yourself`)}host;panel=new rM;line=It("debris-hud");data=null;gen=0;note="";detail=null;detailGen=0;async refresh(t){if(t===null)return;const e=++this.gen;this.dropDetail(),this.data&&this.data.head!==t&&(this.data=null,this.deselect());let i;try{i=await this.host.client.debris()}catch(l){i=l instanceof Error?l:new Error(String(l))}if(e!==this.gen)return;if(i instanceof Error)this.note=`update failed: ${Lp(i)}`,this.host.announce(`debris unavailable: ${Lp(i)}`);else if(i.head!==t)this.note=`update of ${qc(i.head)} not applied: other scan`,this.host.announce(`debris not applied: it is of ${qc(i.head)} but the layout of ${qc(t)} (different scans); waiting for the next update`);else{if(this.note="",!this.host.view.setDebris(f0(i),t))return;this.data=i}const s=this.data?.head===t?this.data:null,r=this.host.view.debris.plan,o=[...r?.overflow.values()??[]].reduce((l,c)=>l+c,0);this.line.textContent=(s?nb(s,o,r?.unplaced??0):"debris: none loaded")+(this.note?` (${this.note})`:"");const a=this.selected();a!==null?this.showDetail(a,!1):this.deselect(),this.host.redraw()}nameOf=t=>this.host.view.model?.planets.find(e=>e.dirId===t)?.path??null;showDetail(t,e){const i=this.data?.head;if(i===void 0)return;const s=this.detail;if(s&&s.id===t&&s.head===i&&s.state.kind!=="failed"){this.panel.showDetail(s.state,this.nameOf),e&&this.say(s.state,!0);return}this.loadDetail(t,i,e)}say(t,e){const i=iM(t);i!==null&&(e||t.kind==="failed")&&this.host.announce(i)}async loadDetail(t,e,i){const s=++this.detailGen;this.detail={id:t,head:e,state:Rp,gen:s},this.panel.showDetail(Rp,this.nameOf);let r;try{r=await this.host.client.debrisDetail(t,e)}catch(a){r=a instanceof Error?a:new Error(String(a))}if(s!==this.detailGen||this.host.view.debris.selected!==t||this.data?.head!==e){this.detail?.gen===s&&(this.detail=null);return}const o=sM(r,t,e);this.detail={id:t,head:e,state:o,gen:s},this.panel.showDetail(o,this.nameOf),this.host.view.debris.selectedName=o.kind==="ready"?Pd(o.detail,32):"",this.say(o,i),this.host.redraw()}pick(t,e,i,s){const r=this.host.view.pickDebrisAt(t,e,i,s),o=this.host.view.debrisPiece(r);if(r===null||!o)return!1;const a=this.host.view.debris;return a.selected=r,a.selectedName="",this.host.announce(`selected a piece of debris: ${Xl[o.cls]}`),this.panel.show(o.cls),this.showDetail(r,!0),this.host.redraw(),!0}get drawn(){return this.host.view.debris.plan?.pieces.filter(t=>this.host.view.debrisPiece(t.id)).length??0}selectFirst(){const t=this.host.view.debris.plan?.pieces.map(i=>this.host.view.debrisPiece(i.id)).find(i=>i!==null)??null;if(!t)return null;const e=this.host.view.debris;return e.selected=t.id,e.selectedName="",this.panel.show(t.cls,!1),this.showDetail(t.id,!1),this.host.redraw(),t.home}dock(t,e,i){if(!this.panel.open)return;const s=this.host.view,r=s.model,o=s.debrisPiece(s.debris.selected);if(!r||!o)return;const a=s.labels.canvas,l=a.getBoundingClientRect();if(l.width===0||l.height===0||a.height===0)return;const c={x:l.left,y:l.top,w:l.width,h:l.height},h={window:{w:innerWidth,h:innerHeight},topLeft:Math.round(l.top+s.infoEnd(i)*l.height/a.height+He.side),topRight:Math.round(this.host.hudBottom()+He.side)};this.panel.fit(Ad(h));const u={...h,track:pM(r,o,t,e,c),panel:this.panel.size(),others:this.host.others().flatMap(f=>mM(f)??[]),discs:Kl(r,t,e,c)},d=Td(u,this.panel.docked);this.panel.dock(d,Zl(d,u).y)}selected(){const t=this.host.view.debris.selected;return t!==null&&this.host.view.debrisPiece(t)?t:null}dropDetail(){this.detailGen++,this.detail=null}deselect(){this.dropDetail();const t=this.host.view.debris;if(t.selected===null&&!this.panel.open)return;t.deselect();const e=this.panel.open&&It("debris-panel").contains(document.activeElement);this.panel.hide(),e&&this.host.release(),this.host.redraw()}}const Pp={cell:3,gap:1,rows:12,upscale:2},Ee=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i};function xM(n,t){const{cell:e,gap:i,rows:s}=Pp,r=Ee("canvas",void 0,"timeline");r.width=n.length*(e+i)-i,r.height=s+1;const o=globalThis.devicePixelRatio>0?globalThis.devicePixelRatio:1,a=Br(Math.max(1,Math.round(Pp.upscale*o)));r.style.width=`${r.width*a/o}px`,r.style.height=`${r.height*a/o}px`,r.setAttribute("role","img"),r.setAttribute("aria-label",t);const l=r.getContext("2d");return l&&(l.fillStyle=Kt.space,l.fillRect(0,0,r.width,r.height),l.fillStyle=Kt.rule,l.fillRect(0,s,r.width,1),l.fillStyle=Kt.ink,tw(n,s).forEach((c,h)=>{c>0&&l.fillRect(h*(e+i),s-c,e,c)})),r}function vM(n){if(n.kind==="loading")return[Ee("p","loading files…","note")];if(n.kind!=="ready")return[Ee("p",n.text,"note")];const t=n.detail,e=nw(t),i=xM(t.buckets,e),s=Ee("p",void 0,"axis");s.style.width=i.style.width;const[r,o]=sw(t);s.append(Ee("span",r),Ee("span",o));const a=[Ee("h3","edits over time"),i,s,Ee("h3","files edited")],l=jS(t.files);for(const u of l){a.push(Ee("p",u.folder,"folder"));const d=Ee("ul");for(const f of u.files){const p=Ee("li");p.append(Ee("span",f.name,"name"),Ee("span",f.edits,"n")),d.append(p)}a.push(d)}const c=QS(t);c!==null&&a.push(Ee("p",c,"note")),l.length===0&&c===null&&a.push(Ee("p","no edits recorded","note"));const h=Ee("p",e,"note");return h.setAttribute("aria-hidden","true"),a.push(h),a}class yM{root=It("drone-panel");section=null;at=null;onClose=()=>{};shown=null;constructor(){_r.subscribe(()=>{this.shown&&!this.root.hidden&&this.showDetail(this.shown)}),this.root.addEventListener("keydown",t=>{t.key==="Escape"&&(t.preventDefault(),this.onClose())})}show(t,e,i=!0){const s=Ee("h2","agent session"),r=Ee("button","close");r.type="button",r.addEventListener("click",()=>this.onClose());const o=Ee("div",void 0,"top");o.append(s,r);const a=Ee("dl");for(const[c,h]of _b(t,e))a.append(Ee("dt",c),Ee("dd",h));this.section=Ee("section",void 0,"detail");const l=this.root.contains(document.activeElement);this.root.replaceChildren(o,a,this.section),this.root.hidden=!1,(i||l)&&r.focus({preventScroll:!0})}showDetail(t){this.shown=t,this.section?.replaceChildren(...vM(t))}get docked(){return this.at?.corner??null}size(){const t=this.root.getBoundingClientRect();return{w:t.width,h:t.height}}fit(t){const e=`${t}px`;this.root.style.maxHeight!==e&&(this.root.style.maxHeight=e)}dock(t,e){const i=t.startsWith("top")?e:0;if(this.at?.corner===t&&this.at.top===i)return;const s=t.endsWith("left"),r=t.startsWith("bottom"),o=this.root.style;o.left=s?`${He.side}px`:"auto",o.right=s?"auto":`${He.side}px`,o.bottom=r?`${He.bottom}px`:"auto",o.top=r?"auto":`${i}px`,this.at={corner:t,top:i}}hide(){this.root.hidden=!0,this.root.replaceChildren(),this.section=null;for(const t of["left","right","top","bottom","maxHeight"])this.root.style[t]="";this.at=null}}const Yc=n=>n.slice(0,7),_M=n=>{if(n.hidden)return null;const t=n.getBoundingClientRect();return t.width>0&&t.height>0?{x:t.left,y:t.top,w:t.width,h:t.height}:null},pa=n=>n instanceof ge?n.title:"something went wrong";class bM{constructor(t){this.host=t,this.panel.onClose=()=>{this.deselect(),t.release()}}host;panel=new yM;line=It("drones-hud");data=null;shown=[];gen=0;note="";detail=null;detailGen=0;async refresh(t){if(t===null)return;const e=++this.gen;this.dropDetail(),this.openAgentSession()&&this.panel.showDetail(Fc),this.data&&this.data.head!==t&&(this.data=null,this.shown=[],this.deselect());let i;try{i=await this.host.client.drones()}catch(r){i=r instanceof Error?r:new Error(String(r))}if(e!==this.gen)return;const s=this.data?.head===t?this.data:null;i instanceof Error?(this.note=`update failed: ${pa(i)}`,this.host.announce(`drones unavailable: ${pa(i)}`),await this.apply(s,t,e)):i.head!==t?(this.note=`update of ${Yc(i.head)} not applied: other scan`,this.host.announce(`drones not applied: they are of ${Yc(i.head)} but the layout of ${Yc(t)} (different scans); waiting for the next update`),await this.apply(s,t,e)):(this.note="",await this.apply(i,t,e))}async apply(t,e,i){const s=this.host.view.model,r=s&&t?v0(t,l=>l==="star"||s.planets.some(c=>c.dirId===l)):null;let o;try{o=await this.host.view.setDrones(r?r.shown.map(y0):[],e,()=>i===this.gen)}catch(l){if(i!==this.gen)return;this.host.announce(`drones not drawn: ${pa(l)}`),this.openAgentSession()&&this.panel.showDetail({kind:"failed",text:`the drones could not be drawn (${pa(l)}); this session's files will show after the next update`});return}if(!o||i!==this.gen)return;this.data=t,this.shown=r?r.shown:[],this.line.textContent=(r?xb(r):"drones: none loaded")+(this.note?` (${this.note})`:"");const a=this.shown.find(l=>l.key===this.host.view.selectedDrone);a?this.showPanel(a,!1):this.deselect(),this.host.redraw()}showPanel(t,e=!0,i=e){const s=t.home==="star"||t.home===null?"the star":this.host.view.model?.planets.find(r=>r.dirId===t.home)?.path??"unknown";this.panel.show(t,s,e),this.showDetail(t,i)}showDetail(t,e){if(t.inferred){this.dropDetail(),this.panel.showDetail({kind:"note",text:ZS});return}const i=this.data?.head;if(i===void 0)return;const s=this.detail;if(s&&s.key===t.key&&s.head===i&&s.state.kind!=="failed"){this.panel.showDetail(s.state),e&&this.say(s.state,!0);return}this.loadDetail(t.key,i,e)}say(t,e){const i=ew(t);i!==null&&(e||t.kind==="failed")&&this.host.announce(i)}async loadDetail(t,e,i){const s=++this.detailGen;this.detail={key:t,head:e,state:Fc,gen:s},this.panel.showDetail(Fc);let r;try{r=await this.host.client.droneDetail(t,e)}catch(a){r=a instanceof Error?a:new Error(String(a))}if(s!==this.detailGen||this.host.view.selectedDrone!==t||this.data?.head!==e){this.detail?.gen===s&&(this.detail=null);return}const o=rw(r,t,e);this.detail={key:t,head:e,state:o,gen:s},this.panel.showDetail(o),this.say(o,i)}pick(t,e,i,s){const r=this.host.view.pickDroneAt(t,e,i,s),o=r===null?void 0:this.shown.find(a=>a.key===r);return o?(this.host.view.selectedDrone=o.key,this.host.announce(`selected a ${o.tool} agent session`),this.showPanel(o),this.host.redraw(),!0):!1}get drawn(){return this.shown.length}selectFirst(){const t=this.shown.find(e=>e.home!==null&&e.home!=="star")??this.shown.find(e=>e.home!==null);return t?(this.host.view.selectedDrone=t.key,this.showPanel(t,!1,!1),this.host.redraw(),t.home):null}dock(t,e,i){if(!this.panelOpen())return;const s=this.host.view,r=s.model,o=this.shown.find(f=>f.key===s.selectedDrone);if(!r||!o||o.home===null)return;const a=s.labels.canvas,l=a.getBoundingClientRect();if(l.width===0||l.height===0||a.height===0)return;const c={x:l.left,y:l.top,w:l.width,h:l.height},h={window:{w:innerWidth,h:innerHeight},topLeft:Math.round(l.top+s.infoEnd(i)*l.height/a.height+He.side),topRight:Math.round(this.host.hudBottom()+He.side)};this.panel.fit(Ad(h));const u={...h,track:YS(r,o.home,o.seed,t,e,c),panel:this.panel.size(),others:this.host.others().flatMap(f=>_M(f)??[]),discs:Kl(r,t,e,c)},d=Td(u,this.panel.docked);this.panel.dock(d,Zl(d,u).y)}openAgentSession(){const t=this.shown.find(e=>e.key===this.host.view.selectedDrone);return t&&!t.inferred?t:void 0}dropDetail(){this.detailGen++,this.detail=null}deselect(){if(this.dropDetail(),this.host.view.selectedDrone===null&&!this.panelOpen())return;this.host.view.selectedDrone=null;const t=this.panelOpen()&&It("drone-panel").contains(document.activeElement);this.panel.hide(),t&&this.host.release(),this.host.redraw()}panelOpen(){return!It("drone-panel").hidden}}const dx=n=>Math.max(1,Math.floor(n/2)),cu=n=>(Ws+2)*n;function Xs(n,t){const e=as(n.text)*t;return{x:(n.align==="centre"?n.x-e/2:n.x)-t,y:n.y-t,w:e+2*t,h:cu(t)}}function SM(n,t){const e=n.getBoundingClientRect();if(e.width===0||e.height===0)return[];const i=n.width/e.width,s=n.height/e.height;return t.flatMap(r=>{const o=r.hidden?null:r.getBoundingClientRect();return o&&o.width>0&&o.height>0?[{x:(o.left-e.left)*i,y:(o.top-e.top)*s,w:o.width*i,h:o.height*s}]:[]})}function wM(n,t,e){const i=hx(t.text);if(i.w===0)return;const s=i.w*e,r=Math.round(t.x),o=Math.round(t.y);n.fillStyle=Kt.space,n.fillRect(r-e,o-e,s+2*e,(i.h+1)*e),n.fillStyle=t.colour;for(let a=0;a<i.h;a++){let l=-1;for(let c=0;c<=i.w;c++){const h=c<i.w&&i.bits[a*i.w+c]===1;h&&l<0&&(l=c),!h&&l>=0&&(n.fillRect(r+l*e,o+a*e,(c-l)*e,e),l=-1)}}}const MM=256;class EM{constructor(t){this.canvas=t;const e=t.getContext("2d",{alpha:!0});if(!e)throw new Error("2D canvas unavailable");this.ctx=e}canvas;ctx;cache=new Map;shown="";px=1;resize(t,e,i,s,r){this.canvas.width!==t&&(this.canvas.width=t),this.canvas.height!==e&&(this.canvas.height=e),this.canvas.style.width=i,this.canvas.style.height=s,this.px=dx(r),this.ctx.imageSmoothingEnabled=!1,this.shown=""}draw(t){const e=this.px,i=t.map(r=>{const o=as(r.text)*e;return{l:r,x:Math.round(r.align==="centre"?r.x-o/2:r.x)-e,y:Math.round(r.y)-e}}),s=`${e}
${i.map(({l:r,x:o,y:a})=>`${o},${a},${r.colour},${r.text}`).join(`
`)}`;if(s!==this.shown){this.shown=s,this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);for(const{l:r,x:o,y:a}of i){const l=`${e}|${r.colour}|${r.text}`;let c=this.cache.get(l);c||(this.cache.size>=MM&&this.cache.clear(),this.cache.set(l,c=fx(r.text,e,r.colour))),this.ctx.drawImage(c,o,a)}}}}function fx(n,t,e){const i=document.createElement("canvas");i.width=Math.max(1,(as(n)+2)*t),i.height=(Ws+2)*t;const s=i.getContext("2d");return s&&wM(s,{text:n,x:t,y:t,colour:e},t),i}function jl(n,t,e,i){const s=fx(n,t,_d(i));return s.style.width=`${s.width/e}px`,s.style.height=`${s.height/e}px`,s.setAttribute("aria-hidden","true"),s}const fi=(n,t,e=`${t}s`)=>`${n} ${n===1?t:e}`,px=n=>n>0?` (+${n} not drawn)`:"";function AM(n){const e=n.counts.markersPerKlocMilli/1e3;return`${n.band}: ${Number.isInteger(e)?e:e.toFixed(1)} debt markers per 1k lines`}const Dd=n=>n?`uncharted: ${n.fogged} of ${fi(n.total,"file")}; ${n.haze} misted (read), ${n.clear} clear (understood)`:"uncharted: unknown, so every file is drawn uncharted",TM=n=>n?`mastery: ${dd(n.clearWeight,n.weight)}% understood (by weight; ${n.clear} of ${fi(n.total,"file")} clear)`:"mastery: unknown, so every file is drawn uncharted";function mx(n,t=null){const e=n.counts,i=[n.path,`${fi(e.loc,"line")}`,AM(n)];e.debtUnknownFiles>0&&i.push(`debt unknown in ${fi(e.debtUnknownFiles,"file")}`),i.push(e.qodoUnknown||e.qodoOpen===null?"qodo findings unknown":fi(e.qodoOpen,"open qodo finding")),i.push(`${fi(e.moons,"test moon")}${px(e.moonOverflow)}`),i.push(`${fi(e.settlements,"file")} on the surface${e.surfaceOverflow>0?` (+${e.surfaceOverflow} unplaced)`:""}`);const s=t?Yl(t,n.dirId):null;return i.push(TM(s),Dd(s)),i}function CM(n,t=null){const e=[n.planets.length===0?"no planets yet: just the star":fi(n.planets.length,"planet")],i=n.star.moonlets.length;return(i>0||n.star.moonletOverflow>0)&&e.push(`${fi(i,"moonlet")} (root files, unmatched tests)${px(n.star.moonletOverflow)}`),n.star.testData>0&&e.push(`${fi(n.star.testData,"test data file")} (ride with the tests, not drawn)`),e.push(Dd(q0(t))),e}const gx=(n,t)=>n?.spots.find(e=>e.planet===(t??-1)),xx=(n,t)=>gx(n,t)?.notes??[];function RM(n,t){return!t||t.spots.length===0?null:`beacons on ${t.spots.map(e=>`${e.planet<0?"the star":n.planets[e.planet]?.path??"a planet"} (${e.notes.length})`).join(", ")}`}function IM(n,t,e=null,i=null){const s=n.planets.map(a=>a.path),r=RM(n,i),o=xx(i,t);return[...Cl(n,t,e,i),...r?[r]:[],...o.length?[`beacon notes, newest first: ${o.join("; ")}`]:[],...s.length?[`planets: ${s.join(", ")}`]:[]].join(". ")}const Cl=(n,t,e=null,i=null)=>{const s=t===null?void 0:n.planets[t],r=s?mx(s,e):CM(n,e),o=i&&(s?Vf(gx(i,t)?.notes.length??0,0):Vf(i.spots.reduce((a,l)=>a+l.notes.length,0),i.unplaced));return o&&r.push(o),r},LM="drag: look · wasd: fly · r f: up down · [ ]: planets · esc: free flight",No=vi("summaryDetail"),ko=vi("announceChanges");function PM(n,t,e,i,s){return No.get()==="brief"?Cl(n,t,e,i).join(". "):[IM(n,t,e,i),...s].join(". ")}function DM(n){No.subscribe(n)}function NM(n){const t=e=>n.setAttribute("aria-live",e?"polite":"off");t(ko.get()),ko.subscribe(t)}let hu=[],wo=null;const Dp=()=>{for(const n of hu)n.checked=n.value===No.get();wo&&(wo.checked=ko.get())};Sd({order:2,build(n){const t=Ut("fieldset");t.append(Ut("legend",void 0,"Screen reader")),hu=Qa(t,"Map description","settings-detail",P0,e=>e,"What the map says it shows: full is the info lines, every planet's name, beacon notes and co-change links; brief is the info lines alone."),wo=mr(t,"Announce changes","Says each change as it happens: a focus, a chart, a live update. Off stops spoken updates, including which planet is focused; the map description still describes it, and the status line is still there to read.");for(const e of hu)e.addEventListener("change",()=>{e.checked&&n(No.set(e.value),`the ${e.value} map description`)});return wo.addEventListener("change",()=>n(ko.set(wo.checked),"announce changes")),Dp(),t},sync:Dp,reset:()=>[No.set("full"),ko.set(!0)]});const kM=100;function FM(n,t,e){let i=0,s=null,r=0,o=!1;const a=c=>{if(i=0,o)return;const h=s===null?0:Math.min(kM,Math.max(0,c-s));s=c,e()&&(r+=h),n({frame:Math.floor(r*Be/1e3),dtMs:h}),t()?i=requestAnimationFrame(a):s=null},l=()=>{!i&&!o&&(i=requestAnimationFrame(a))};return l(),{wake:l,stop:()=>{o=!0,i&&cancelAnimationFrame(i)}}}const OM=["hud","counts","panel","drone-panel","crew-panel","debris-panel","tree","connections","help-panel","demo-badge"];function sl(n){if(!(n instanceof HTMLElement)||n.hidden||n.closest("[hidden]"))return null;const t=n.getBoundingClientRect();return t.width>0&&t.height>0?{x:t.left,y:t.top,w:t.width,h:t.height}:null}const vx=n=>{const t=document.querySelector(`[data-tour="${n}"]`);return t&&sl(t)?t:null},Np=n=>{const t=vx(n);return t?{text:t.dataset.tourText??(n==="start-here"?"its heaviest files you haven't understood yet, in order":"it is beside the map")}:null};function UM(n){const t=s=>{const r=s===null||s==="star"?-1:n.view.model?.planets.findIndex(o=>o.dirId===s)??-1;r<0?n.home():n.focus(r)},e=n.client;let i=!1;return{scene:()=>n.view.model?{model:n.view.model,fog:n.view.fog}:null,has:()=>({drones:n.drones.drawn>0,crew:n.crew.aboard,debris:n.debris.drawn>0}),suggestions:()=>({startHere:Np("start-here"),mission:Np("mission")}),go(s){n.deselect(),s.kind==="home"?n.still()||n.home():s.kind==="planet"?t(s.dirId):s.kind==="drone"?t(n.drones.selectFirst()):s.kind==="crew"?(n.home(),n.crew.selectFirst()):s.kind==="debris"&&t(n.debris.selectFirst()),n.redraw()},clear:()=>n.deselect(),announce:s=>n.announce(s),release:()=>n.release(),avoid:()=>OM.flatMap(s=>sl(document.getElementById(s))??[]),prefer:()=>{const s=n.view.model,r=n.view.labels.canvas,o=r.getBoundingClientRect();if(!s||o.height===0||r.height===0)return[];const a=o.top+n.view.infoEnd(n.focused())*o.height/r.height;return[{x:0,y:0,w:innerWidth,h:Math.max(n.hudBottom(),a)},...Kl(s,n.frame(),n.pose(),{x:o.left,y:o.top,w:o.width,h:o.height})]},window:()=>({w:innerWidth,h:innerHeight}),target(s){if(s==="start-here"||s==="mission")return vx(s);const r=document.getElementById(s==="review"?"panel":"help-toggle");return sl(r)?r:null},...e.tour?{seen:async()=>(await e.tour())?.seen??null}:{},...e.tourSeen?{markSeen:async()=>{await e.tourSeen()}}:{},ready:()=>n.ready(),modal(s){const r=document.getElementById("stage");r&&(s?(i=r.inert,r.inert=!0):r.inert=i)},idle:()=>n.still()&&n.view.selectedDrone===null&&n.view.selectedPerson===null&&n.view.debris.selected===null&&!["help-panel","tree","connections"].some(s=>sl(document.getElementById(s)))}}const Kc={pixel:"pixel",dyslexic:"OpenDyslexic",plain:"plain"},yx=()=>k0("font"),zr=()=>yx()!=="pixel",BM=["font","textSize","contrast"];function Yo(n){Vl((t,e)=>{BM.includes(t)&&n(e.font)})}function Ql(n,t,e,i,s=!1){if(!zr())return jl(n,t,e,i);const r=document.createElement("span");return r.className="ui-text",r.textContent=n,r.style.color=_d(i),r.style.fontSize=`${Ws*t/e}px`,r.style.padding=`${t/e}px`,s||r.setAttribute("aria-hidden","true"),r}const zM=()=>devicePixelRatio||1;function Mo(n,t=zM()){const e=n.dataset.text;if(!e)return;const i=Number(n.dataset.px??2),s=Math.max(1,Math.round(i*t)),r=n.classList.contains("logo")?s:Br(s),o=n.dataset.name??(n.dataset.name=n.querySelector(":scope > .sr")?.textContent??n.textContent??"");if(n.dataset.named!==void 0&&(n.removeAttribute("aria-label"),delete n.dataset.named),zr()&&!n.classList.contains("logo")){const l=n instanceof HTMLButtonElement||n instanceof HTMLAnchorElement;n.textContent=l?e:o,l&&o!==e&&!n.hasAttribute("aria-label")&&(n.setAttribute("aria-label",o),n.dataset.named=""),n.style.fontSize=`${Ws*i*r/s}px`;return}if(n.style.fontSize="",!n.querySelector(":scope > .sr")){const l=document.createElement("span");l.className="sr",l.textContent=o,n.replaceChildren(l)}if(n.querySelector(":scope > canvas.bitmap")?.remove(),n.dataset.scale)return;const a=jl(e,r,t,n.classList.contains("accent")?Kt.accent:Kt.ink);a.classList.add("bitmap"),n.prepend(a)}function rl(n=document){for(const t of n.querySelectorAll(".bitmap-host"))Mo(t)}function WM(n,t,e,i){return n==="Escape"?{do:"skip"}:n==="ArrowRight"?{do:"next"}:n==="ArrowLeft"?{do:"back"}:n!=="Tab"||i===0?null:t?{do:"focus",index:e<=0?i-1:e-1}:{do:"focus",index:e<0||e>=i-1?0:e+1}}class $M{constructor(t){this.on=t,this.root.addEventListener("keydown",e=>{if(e.altKey||e.ctrlKey||e.metaKey)return;const i=this.buttons(),s=WM(e.key,e.shiftKey,i.findIndex(r=>r===document.activeElement),i.length);s&&(e.preventDefault(),e.stopPropagation(),s.do==="focus"?i[s.index].focus({preventScroll:!0}):this.on[s.do]())}),this.root.addEventListener("focusout",e=>{e.relatedTarget===null&&queueMicrotask(()=>{this.open&&!this.root.contains(document.activeElement)&&this.root.querySelector('[data-key="next"]')?.focus({preventScroll:!0})})})}on;root=It("tour");restore=null;px=2;dpr=1;shown=null;at=null;get open(){return!this.root.hidden}show(t,e,i){if(!this.open){const s=document.activeElement;this.restore=s instanceof HTMLElement&&s!==document.body&&!this.root.contains(s)?s:null}this.shown={step:t,index:e,count:i},this.render(),this.root.hidden=!1,this.root.querySelector('[data-key="next"]')?.focus({preventScroll:!0})}hide(t){if(!this.open)return;const e=this.root.contains(document.activeElement);this.root.hidden=!0,this.root.replaceChildren(),this.shown=null,this.at=null;const i=this.restore;this.restore=null,e&&(i&&i.isConnected&&!i.closest("[hidden]")?i.focus({preventScroll:!0}):t())}size(){const t=this.root.getBoundingClientRect();return{w:Math.ceil(t.width),h:Math.ceil(t.height)}}moveTo(t){this.root.style.left=`${t.x}px`,this.root.style.top=`${t.y}px`,this.at=t}scale(t,e){t===this.px&&e===this.dpr||(this.px=t,this.dpr=e,this.shown&&this.render())}buttons(){return[...this.root.querySelectorAll("button")].filter(t=>!t.disabled)}bitmap(t,e,i){const s=document.createElement(t);return s.className="bitmap-host",s.dataset.text=e,s.dataset.px=String(this.px/this.dpr),s.textContent=i,s}button(t,e,i,s){const r=this.bitmap("button",e,i);return r.type="button",r.dataset.key=t,r.addEventListener("click",s),r}render(){const{step:t,index:e,count:i}=this.shown,s=this.root.contains(document.activeElement)&&document.activeElement instanceof HTMLElement?document.activeElement.dataset.key:void 0,r=document.createElement("div");r.className="top";const o=this.bitmap("p",`${e+1} / ${i}`,`Step ${e+1} of ${i}`);o.classList.add("count"),r.append(o,this.button("skip","skip tour","Skip the tour",()=>this.on.skip()));const a=t.id==="welcome",l=a?document.createElement("h2"):this.bitmap("h2",t.title,t.title);a&&(l.className="plain",l.textContent=t.title),l.id="tour-title";const c=document.createElement("div");c.className="tour-logo";const h=document.createElement("div");h.id="tour-text";for(const p of t.text){const v=document.createElement("p");v.textContent=p,h.append(v)}const u=document.createElement("div");u.className="actions";const d=this.button("back","back","Back: the previous step",()=>this.on.back());d.disabled=e===0;const f=e===i-1;u.append(d,this.button("next",f?"finish":"next",f?"Finish the tour":"Next step",()=>this.on.next())),this.root.replaceChildren(...a?[r,c,l,h,u]:[r,l,h,u]);for(const p of this.root.querySelectorAll(".bitmap-host"))Mo(p,this.dpr);s&&this.root.querySelector(`[data-key="${s}"]`)?.focus({preventScroll:!0})}}const GM=8,HM=(n,t)=>Math.max(0,Math.min(n.x+n.w,t.x+t.w)-Math.max(n.x,t.x))*Math.max(0,Math.min(n.y+n.h,t.y+t.h)-Math.max(n.y,t.y)),uu=(n,t)=>t.reduce((e,i)=>e+HM(n,i),0);function VM(n,t,e=GM){const{w:i,h:s}=n,r=e,o=Math.max(e,t.w-e-i),a=Math.max(e,Math.round((t.w-i)/2)),l=e,c=Math.max(e,t.h-e-s),h=Math.max(e,Math.round((t.h-s)/2));return[[a,c],[r,c],[o,c],[r,h],[o,h],[a,l],[r,l],[o,l]].map(([u,d])=>({x:u,y:d,w:i,h:s}))}function kp(n,t,e,i=[]){const r=VM(n,t).map((o,a)=>({s:o,i:a,hard:uu(o,e),soft:uu(o,i)}));return r.sort((o,a)=>o.hard-a.hard||o.soft-a.soft||o.i-a.i),r[0].s}function XM(n,t,e){return n.x>=0&&n.y>=0&&n.x+n.w<=t.w&&n.y+n.h<=t.h&&uu(n,e)===0}const qM=(n,t,e=`${t}s`)=>`${n} ${n===1?t:e}`,YM=n=>n.length<2?n.join(""):`${n.slice(0,-1).join(", ")} or ${n[n.length-1]}`;function KM(n){if(n.length===0)return null;let t=0;return n.forEach((e,i)=>{(e.fogged??0)>(n[t].fogged??0)&&(t=i)}),t}function Zc(n){const t=KM(n.planets),e=t===null?{kind:"home"}:{kind:"planet",dirId:n.planets[t].dirId},i=[!n.drones&&"agent sessions",!n.crew&&"teammates",!n.debris&&"stale branches"].filter(l=>typeof l=="string"),s=[];s.push({id:"welcome",title:"welcome aboard, captain",stop:{kind:"home"},point:null,text:["This is your repository as a star system. The star is the repo, each top-level folder is a planet and its files are settlements on it. Moons are test files, and a bigger planet holds more lines of code.",...n.planets.length===0?["There are no planets yet: just the star."]:[],...i.length?[`This scan has no ${YM(i)}, so the tour skips ${i.length===1?"that stop":"those stops"}.`]:[]]});const r=n.fog;s.push({id:"fog",title:"fog of war",stop:e,point:null,text:["Cloud covers code you haven't reviewed since someone else changed it: an agent, a teammate or an unknown author. Mist means you've read it; clear sky means you've understood it.",r?`In this repo: ${r.fogged} of ${qM(r.total,"file")} under cloud, ${r.haze} misted, ${r.clear} clear.`:"The fog is unknown right now, so every file is drawn under cloud."]}),n.drones&&s.push({id:"drones",title:"drones",stop:{kind:"drone"},point:null,text:["Each drone is one of your AI agent sessions, circling the planet where it edited most. Its panel lists the files it edited, and when. Click a drone to open it."]}),n.crew&&s.push({id:"crew",title:"the crew",stop:{kind:"crew"},point:null,text:["The ship carries everyone who committed in the scan window; the captain in the gold cap is you. Click a porthole to see what someone touched."]}),n.debris&&s.push({id:"debris",title:"space debris",stop:{kind:"debris"},point:null,text:["Satellite junk is stale work: abandoned branches, merged branches never deleted and orphaned agent branches. Its panel shows the command to clean it up, which you run yourself; Commet never does."]}),s.push({id:"clear",title:"clearing the fog",stop:e,point:"review",text:["Click a planet, or press [ and ], and its unseen files are listed in the review panel. Open one and read its diff: its cloud thins to mist.",...n.mission?["A mission asks you about what you read; answer it and the mist clears."]:[]]});const o="The help button explains every colour and shape, and replays this tour. The gear opens the accessibility settings: font, text size, contrast and motion, where reduce motion lives now. Clear skies, captain.",a=t===null?"the star":n.planets[t].path;if(n.startHere)s.push({id:"start",title:"start here",stop:e,point:"start-here",text:[`Start with ${a}: the start-here list in the review panel shows ${n.startHere.text}.`,o]});else if(n.mission)s.push({id:"start",title:"start here",stop:e,point:"mission",text:[`Today's mission: ${n.mission.text}.`,o]});else{const l=t===null?null:n.planets[t],c="Start with the star: its files are listed in the review panel.",h=l?l.fogged===null?`Start with ${l.path}: open a file in the review panel and read it.`:l.fogged>0?`Start with ${l.path}: it has the most code under cloud.`:n.fog&&n.fog.fogged>0?c:"Nothing here is under cloud: fly around and explore.":c;s.push({id:"start",title:"start here",stop:e,point:"help",text:[h,o]})}return s}const Fp="tour-target",ZM=20,Op=n=>n instanceof ge?n.title:n instanceof Error?n.message:"something went wrong";class JM{constructor(t,e=i=>new $M(i)){this.host=t,this.card=e({next:()=>this.next(),back:()=>this.back(),skip:()=>this.end("skipped")})}host;card;steps=[];index=-1;marked=!1;epoch=0;held=!1;pointed=null;get running(){return this.index>=0}get step(){return this.steps[this.index]??null}get count(){return this.running?this.steps.length:0}async autoStart(){if(!this.host.seen)return;const t=this.epoch;let e;try{e=await this.host.seen()}catch(i){t===this.epoch&&this.host.announce(`first-run tour not shown: ${Op(i)}; the help button replays it`);return}e!==!1||t!==this.epoch||(await this.settled(),!(t!==this.epoch||this.running||this.host.idle&&!this.host.idle())&&this.start())}async rescan(){if(!this.running)return;const t=this.epoch;if(await this.settled(),t!==this.epoch||!this.running)return;const e=this.facts();if(!e){this.end("skipped");return}const i=Zc(e),s=l=>l.map(c=>`${c.id} ${JSON.stringify(c.stop)}`).join("|"),r=this.steps[this.index];if(s(i)===s(this.steps)){i[this.index]=r,this.steps=i;return}let o=i.findIndex(l=>l.id===r.id);const a=o>=0&&JSON.stringify(i[o].stop)===JSON.stringify(r.stop);if(o<0){const l=new Set(this.steps.slice(this.index+1).map(c=>c.id));o=i.findIndex(c=>l.has(c.id)),o<0&&(o=i.length-1)}this.steps=i,this.index=o,a?(i[o]=r,this.card.show(r,o,i.length),this.relayout()):this.show()}async settled(){let t=this.host.ready?.();for(let e=0;t!==void 0&&e<ZM;e++){await t.catch(()=>{});const i=this.host.ready();if(i===t)break;t=i}}start(){const t=this.facts();if(!t){this.host.announce("the tour starts once the map is drawn");return}this.steps=Zc(t),this.index=0,this.epoch++,this.show()}next(){if(this.running){if(this.index>=this.steps.length-1){this.end("finished");return}this.index++,this.show()}}back(){!this.running||this.index===0||(this.index--,this.show())}skip(){this.end("skipped")}relayout(){if(!this.running||!this.card.open)return;const t=this.card.at,e=this.host.window(),i=this.card.size();t&&t.w===i.w&&t.h===i.h&&XM(t,e,this.host.avoid())||this.card.moveTo(kp(i,e,this.host.avoid(),this.host.prefer?.()??[]))}scale(t,e){this.card.scale(t,e),this.relayout()}facts(){const t=this.host.scene();if(!t)return null;const{fog:e,model:i}=t;return{planets:i.planets.map(s=>({dirId:s.dirId,path:s.path,fogged:e?Yl(e,s.dirId)?.fogged??null:null})),fog:q0(e),...this.host.has(),...this.host.suggestions()}}show(){let t=this.steps[this.index];if(this.host.go(t.stop),t.id==="start"){const e=this.facts(),i=e?Zc(e).at(-1):void 0;i&&(t=this.steps[this.index]=i)}this.point(t.point),this.card.show(t,this.index,this.steps.length),this.held||(this.held=!0,this.host.modal?.(!0)),this.card.moveTo(kp(this.card.size(),this.host.window(),this.host.avoid(),this.host.prefer?.()??[]))}point(t){this.pointed?.classList.remove(Fp),this.pointed=t===null?null:this.host.target(t),this.pointed?.classList.add(Fp)}end(t){this.running&&(this.epoch++,this.index=-1,this.steps=[],this.point(null),this.host.clear(),this.held&&(this.held=!1,this.host.modal?.(!1)),this.card.hide(()=>this.host.release()),this.host.announce(t==="finished"?"tour finished":"tour skipped: the help button replays it"),this.markSeen())}async markSeen(){if(!(this.marked||!this.host.markSeen)){this.marked=!0;try{await this.host.markSeen()}catch(t){this.marked=!1,this.host.announce(`the tour couldn't be recorded as seen (${Op(t)}), so it may show again next launch`)}}}}const jM=(n,t)=>n<t?-1:n>t?1:0,Sr=n=>{const t=n.lastIndexOf("/");return t<0?"":n.slice(0,t)};function QM(n,t){const e=new Map,i=new Map,s=new Set(t.star.moonlets.map(h=>h.fileId)),r=new Map,o=new Map,a=new Map;for(const h of t.planets){r.set(h.path,h.dirId),a.set(h.dirId,h.surface.settlements.length+h.surface.overflow+h.moons.length+h.moonOverflow);for(const u of h.surface.settlements)e.set(u.fileId,{planet:h.dirId,cell:u.cell});for(const u of h.moons)i.set(u.fileId,h.dirId);for(const u of h.surface.continents)u.dirId!==h.dirId&&o.set(u.dirId,{planet:h.dirId,cell:u.seedCell})}const l=new Map(n.dirs.map(h=>[h.path,h.id])),c=h=>{for(let u=h;u!=="";u=Sr(u)){const d=r.get(u);if(d)return d}return null};return{file(h,u){const d=e.get(h);if(d)return{kind:"settlement",planet:d.planet,cell:d.cell};const f=i.get(h);if(f)return{kind:"moon",planet:f};if(s.has(h))return{kind:"moonlet"};const p=c(Sr(u));return p?{kind:"unplaced",planet:p}:{kind:"star"}},dir(h){const u=c(h);if(!u)return{kind:"star"};for(let d=h;r.get(d)!==u;d=Sr(d)){const f=o.get(l.get(d)??"");if(f?.planet===u)return{kind:"continent",planet:u,cell:f.cell}}return{kind:"planet",planet:u}},planet:h=>{const u=r.get(h);return u?{id:u,files:a.get(u)}:null}}}function _x(n){n.children.sort((t,e)=>t.kind===e.kind?jM(t.name,e.name):t.kind==="dir"?-1:1);for(const t of n.children)t.kind==="dir"&&_x(t)}function Up(n,t){const e=QM(n,t),i={kind:"dir",path:"",name:"",place:{kind:"star"},planet:null,children:[]},s=new Map([["",i]]),r=o=>{let a=s.get(o);if(a)return a;const l=r(Sr(o));return a={kind:"dir",path:o,name:o.slice(o.lastIndexOf("/")+1),place:e.dir(o),planet:e.planet(o),children:[]},l.children.push(a),s.set(o,a),a};for(const o of n.files)r(Sr(o.path)).children.push({kind:"file",id:o.id,path:o.path,name:o.path.slice(o.path.lastIndexOf("/")+1),place:e.file(o.id,o.path)});return _x(i),i}const t1=["clear","haze","fogged"],Bp=n=>t1[n];function e1(n,t){const e=Ml(t),i=OS(t),s=new Map,r=l=>{const c={fogged:0,haze:0,clear:0,total:0,weight:0,clearWeight:0};for(const h of l.children){if(h.kind==="file"){const d=Bp(e(h.id)),f=i(h.id);c[d]++,c.total++,c.weight+=f,d==="clear"&&(c.clearWeight+=f);continue}const u=r(h);c.fogged+=u.fogged,c.haze+=u.haze,c.clear+=u.clear,c.total+=u.total,c.weight+=u.weight,c.clearWeight+=u.clearWeight}return s.set(l,c),c},o=r(n);return{level:l=>Bp(e(l.id)),dir:l=>l.planet===null?s.get(l)??{fogged:0,haze:0,clear:0,total:0,weight:0,clearWeight:0}:Yl(t,l.planet.id)??{fogged:l.planet.files,haze:0,clear:0,total:l.planet.files,weight:l.planet.files,clearWeight:0},all:o}}const zp=200;function n1(n,t,e=new Map){const i=[],s=(r,o,a)=>{const l=r.children.length,c=Math.min(l,e.get(r.path)??zp);for(let u=0;u<c;u++){const d=r.children[u];i.push({node:d,level:o,setsize:l,posinset:u+1,parent:a}),d.kind==="dir"&&t.has(d.path)&&s(d,o+1,i.length-1)}const h=l-c;h>0&&i.push({node:{kind:"more",path:`${r.path}/`,name:`${h} more`,dir:r,hidden:h,next:Math.min(h,zp)},level:o,setsize:l,posinset:c+1,parent:a})};return s(n,1,-1),i}const i1=(n,t)=>`${n} ${t}${n===1?"":"s"}`,s1={fogged:"fogged",haze:"misted",clear:"clear"},r1={fogged:"fogged",haze:"misted (read)",clear:"clear (understood)"};function o1(n){const t=[n.haze>0?`${n.haze} misted`:"",n.fogged>0?`${n.fogged} fogged`:""].filter(Boolean);return[`${dd(n.clearWeight,n.weight)}%`,...t].join(" · ")}function a1(n,t){return n.kind==="more"?`show ${n.next}`:n.kind==="file"?s1[t.level(n)]:o1(t.dir(n))}function bx(n,t){if(n.kind==="file")return r1[t.level(n)];const e=t.dir(n);return`mastery ${dd(e.clearWeight,e.weight)}% by weight, ${e.clear} of ${i1(e.total,"file")} clear (understood), ${e.haze} misted (read), ${e.fogged} fogged${n.planet===null?"":", counted as its planet"}`}function l1(n,t){return n.kind==="more"?`${n.hidden} more not shown, open to show ${n.next}`:`${n.name}, ${n.kind==="dir"?"folder":"file"}, ${bx(n,t)}`}function c1(n,t,e){if(e===null)return{kind:n?.star.moonlets.some(r=>r.fileId===t)?"moonlet":"star"};const i=n?.planets.find(r=>r.dirId===e),s=i?.surface.settlements.find(r=>r.fileId===t);return s?{kind:"settlement",planet:e,cell:s.cell}:{kind:i?.moons.some(r=>r.fileId===t)?"moon":"unplaced",planet:e}}function h1(n,t,e){const i=r=>e?.planets.find(o=>o.dirId===r)?.path??"a planet",s=t.kind==="settlement"?`focused the planet ${i(t.planet)}, turned to its settlement`:t.kind==="moon"?`focused the planet ${i(t.planet)}; the file is one of its test moons`:t.kind==="unplaced"||t.kind==="planet"||t.kind==="continent"?`focused the planet ${i(t.planet)}; the file isn't drawn on the map`:t.kind==="moonlet"?"showing the star; the file is one of its moonlets":"showing the star; the file has no body of its own";return`start here: ${n.path}, ${n.state==="haze"?"misted (read)":"fogged"}, weight ${n.weight}: ${s}`}function u1(n,t){const e=i=>t.planets.find(s=>s.dirId===i)?.path??"a planet";switch(n.kind){case"settlement":return`a settlement on the planet ${e(n.planet)}`;case"moon":return`a test moon of the planet ${e(n.planet)}`;case"unplaced":return`not drawn on the map, so showing its folder's planet, ${e(n.planet)}`;case"planet":return`the planet ${e(n.planet)}`;case"continent":return`a continent of the planet ${e(n.planet)}`;case"moonlet":return"a moonlet of the star";case"star":return"no planet of its own, so showing the star"}}const d1=(n,t,e)=>`focused ${n.path}${n.kind==="dir"?"/":""}: ${u1(n.place,e)}; ${bx(n,t)}`,f1=n=>n instanceof ge?n.title:"something went wrong",Wp=n=>n.slice(0,7),Ln=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i};class p1{constructor(t){this.host=t,this.toggle.type="button",this.toggle.setAttribute("aria-controls","tree"),this.toggle.setAttribute("aria-expanded","false"),this.toggle.replaceChildren(this.toggleName),this.toggle.addEventListener("click",()=>this.isOpen?this.close(!1):this.open()),this.closeButton.type="button",this.closeButton.addEventListener("click",()=>this.close(!0));const e=Ln("div",void 0,"top");e.append(Ln("h2","files")),t.connections&&(this.connectionsButton.type="button",this.connectionsButton.addEventListener("click",()=>this.showConnections()),e.append(this.connectionsButton)),e.append(this.closeButton),this.list.setAttribute("role","tree"),this.list.setAttribute("aria-label","folders and files, with their fog"),this.list.addEventListener("keydown",i=>this.key(i)),this.root.addEventListener("keydown",i=>{i.key==="Escape"&&(i.preventDefault(),this.close(!0))}),this.root.replaceChildren(e,this.note,this.list),Yo(()=>this.scale(this.px,this.dpr))}host;root=It("tree");toggle=It("tree-toggle");toggleName=Ln("span","directory view","sr");closeButton=Ln("button","close");connectionsButton=Ln("button","connections");note=Ln("p","","note");list=Ln("div",void 0,"rows");layout=null;fog=null;source=null;tree=null;rows=[];rowEls=[];expanded=new Set;shown=new Map;activePath=null;loadNote="";gen=0;enterRows=!1;px=2;dpr=1;onOpen;get isOpen(){return!this.root.hidden}scale(t,e){this.px=t,this.dpr=e;const i=Ql("files",t,e,Kt.ink);i.classList.add("bitmap"),this.toggle.replaceChildren(i,this.toggleName)}setLayout(t){this.layout=t,this.source&&this.source.head!==t.source.head&&(this.source=null),this.tree=this.source?Up(this.source,t):null,this.isOpen&&(this.render(),this.load())}setFog(t){this.fog=t,this.render()}open(){this.onOpen?.(),this.root.hidden=!1,this.toggle.setAttribute("aria-expanded","true"),this.render(),this.load();const t=this.rowEls[this.activeIndex()];this.enterRows=!t,(t??this.closeButton).focus({preventScroll:!0})}close(t){this.root.hidden=!0,this.toggle.setAttribute("aria-expanded","false"),t&&this.host.release()}async load(){const t=this.layout;if(!t||!this.isOpen||this.source?.head===t.source.head)return;const e=++this.gen,i=()=>e!==this.gen||this.layout!==t;this.loadNote="loading the file list…",this.render();let s;try{s=await this.host.client.files()}catch(r){if(i())return;this.loadNote=`file list unavailable: ${f1(r)}`,this.host.announce(this.loadNote),this.render();return}if(!i()){if(s.head!==t.source.head){this.loadNote=`file list not shown: it is of ${Wp(s.head)} but the map of ${Wp(t.source.head)} (different scans); waiting for the next update`,this.host.announce(this.loadNote),this.render();return}this.loadNote="",this.source=s,this.tree=Up(s,t),this.render()}}rowFog(t){return e1(t,this.fog&&this.fog.head===this.source?.head?this.fog:null)}activeIndex(){for(let t=this.activePath;t!==null&&t!=="";t=Sr(t)){const e=this.rows.findIndex(i=>i.node.path===t);if(e>=0)return e}return 0}noteText(t){if(this.loadNote)return this.loadNote;if(!this.layout)return"waiting for the map…";if(!t)return"";const e=this.fog!==null&&this.fog.head===this.source?.head;return Dd(e?t.all:null)}render(){if(!this.isOpen)return;const t=this.tree,e=t?this.rowFog(t):null;this.note.textContent=this.noteText(e);const i=this.rowEls.some(o=>o===document.activeElement)||this.enterRows&&document.activeElement===this.closeButton;this.rows=t?n1(t,this.expanded,this.shown):[];const s=this.activeIndex();if(this.activePath=this.rows[s]?.node.path??this.activePath,this.syncConnections(),this.rowEls=e?this.rows.map((o,a)=>this.rowEl(o,a,a===s,e)):[],this.list.replaceChildren(...this.rowEls),this.rows.length===0&&t&&this.list.append(Ln("p","no files","note")),this.rowEls.length>0&&(this.enterRows=!1),!i)return;const r=this.rowEls[s];r||(this.enterRows=!0),(r??this.closeButton).focus({preventScroll:!0})}rowEl(t,e,i,s){const r=t.node,o=r.kind==="dir"&&this.expanded.has(r.path),a=Ln("div",void 0,r.kind==="file"?`row file ${s.level(r)}`:`row ${r.kind}`);a.setAttribute("role","treeitem"),a.setAttribute("aria-level",String(t.level)),a.setAttribute("aria-setsize",String(t.setsize)),a.setAttribute("aria-posinset",String(t.posinset)),a.setAttribute("aria-label",l1(r,s)),r.kind==="dir"&&a.setAttribute("aria-expanded",String(o)),i&&a.setAttribute("aria-selected","true"),a.tabIndex=i?0:-1,a.style.paddingLeft=`${(t.level-1)*2}ch`;const l=Ln("span",r.kind==="dir"?o?"▾":"▸":" ","twisty");l.setAttribute("aria-hidden","true");const c=Ln("span",r.kind==="dir"?`${r.name}/`:r.name,"name"),h=Ln("span",a1(r,s),"tag");for(const u of[c,h])u.setAttribute("aria-hidden","true");return a.append(l,c,h),r.kind==="dir"&&l.addEventListener("click",u=>{u.stopPropagation(),this.moveTo(e,!1),this.setExpanded(r.path,!o)}),a.addEventListener("click",()=>this.openRow(e)),a.addEventListener("focus",()=>this.moveTo(e,!1)),a}activeFile(){const t=this.rows[this.activeIndex()]?.node;return t?.kind==="file"?t:null}syncConnections(){const t=this.activeFile();this.connectionsButton.disabled=t===null,this.connectionsButton.setAttribute("aria-label",t?`Connections of ${t.path}: what it imports, what imports it and what changes with it (C)`:"Connections: choose a file first")}showConnections(){const t=this.activeFile();t&&this.host.connections&&this.host.connections(t)}moveTo(t,e){const i=this.rowEls[t],s=this.rows[t];if(!i||!s)return;const r=this.rowEls[this.activeIndex()];r&&r!==i&&(r.tabIndex=-1,r.removeAttribute("aria-selected")),this.activePath=s.node.path,this.syncConnections(),i.tabIndex=0,i.setAttribute("aria-selected","true"),e&&i.focus()}setExpanded(t,e){e?this.expanded.add(t):this.expanded.delete(t),this.render()}openRow(t){const e=this.rows[t],i=this.tree,s=this.layout;if(!e||!i||!s)return;this.moveTo(t,!1);const r=e.node;if(r.kind==="more"){this.showMore(r);return}if(r.kind==="file"&&this.host.pick?.(r))return;const o=d1(r,this.rowFog(i),s);r.kind==="dir"&&!this.expanded.has(r.path)&&this.setExpanded(r.path,!0),this.host.open(r.place,o)}showMore(t){const e=t.dir.children.length-t.hidden;this.shown.set(t.dir.path,e+t.next),this.activePath=t.dir.children[e].path,this.render()}key(t){if(t.altKey||t.ctrlKey||t.metaKey)return;const e=this.activeIndex(),i=this.rows[e];if(!i)return;const s=i.node;switch(t.key){case"ArrowDown":this.moveTo(Math.min(e+1,this.rows.length-1),!0);break;case"ArrowUp":this.moveTo(Math.max(e-1,0),!0);break;case"Home":this.moveTo(0,!0);break;case"End":this.moveTo(this.rows.length-1,!0);break;case"ArrowRight":s.kind==="dir"&&!this.expanded.has(s.path)?this.setExpanded(s.path,!0):this.rows[e+1]?.parent===e&&this.moveTo(e+1,!0);break;case"ArrowLeft":s.kind==="dir"&&this.expanded.has(s.path)?this.setExpanded(s.path,!1):i.parent>=0&&this.moveTo(i.parent,!0);break;case"Enter":this.openRow(e);break;case"c":case"C":if(s.kind!=="file"||!this.host.connections)return;this.host.connections(s);break;default:return}t.preventDefault()}}const Nd=[{codes:["KeyW","ArrowUp"],keys:["W","↑"],fly:"forward",does:"fly forward"},{codes:["KeyS","ArrowDown"],keys:["S","↓"],fly:"back",does:"fly back"},{codes:["KeyA","ArrowLeft"],keys:["A","←"],fly:"left",does:"fly left"},{codes:["KeyD","ArrowRight"],keys:["D","→"],fly:"right",does:"fly right"},{codes:["KeyR"],keys:["R"],fly:"up",does:"rise"},{codes:["KeyF"],keys:["F"],fly:"down",does:"fall"}],kd=[{values:["]","n"],keys:["]","N"],action:"next",does:"focus the next planet"},{values:["[","p"],keys:["[","P"],action:"previous",does:"focus the previous planet"},{values:["Escape"],keys:["Esc"],action:"release",does:"back to free flight"},{values:["Home","h"],keys:["Home","H"],action:"home",does:"back to the start view"}],$p=new Map(Nd.flatMap(n=>n.codes.map(t=>[t,n.fly]))),m1=new Map(kd.flatMap(n=>n.values.map(t=>[t,n.action]))),g1=[...Nd,...kd].map(({keys:n,does:t})=>({keys:n,does:t})),x1=4;class v1{constructor(t,e){this.el=t,this.h=e,t.addEventListener("pointerdown",s=>{s.button===0&&(t.focus({preventScroll:!0}),t.setPointerCapture(s.pointerId),this.press={id:s.pointerId,x:s.clientX,y:s.clientY,moved:0})}),t.addEventListener("pointermove",s=>{!this.press||s.pointerId!==this.press.id||(this.drag[0]+=s.movementX,this.drag[1]+=s.movementY,this.press.moved+=Math.abs(s.movementX)+Math.abs(s.movementY),e.wake())});const i=(s,r)=>{if(!this.press||s.pointerId!==this.press.id)return;const o=r&&this.press.moved<x1;if(this.press=null,r||(this.drag=[0,0]),o){const a=t.getBoundingClientRect();e.click(s.clientX-a.left,s.clientY-a.top)}e.wake()};t.addEventListener("pointerup",s=>i(s,!0)),t.addEventListener("pointercancel",s=>i(s,!1)),t.addEventListener("wheel",s=>{s.preventDefault(),this.wheel+=s.deltaMode===1?s.deltaY*16:s.deltaY,e.wake()},{passive:!1}),t.addEventListener("keydown",s=>{if(s.altKey||s.ctrlKey||s.metaKey)return;const r=$p.get(s.code);if(r){this.keys.add(r),s.preventDefault(),e.wake();return}const o=m1.get(s.key);o&&(o==="next"?e.cycle(1):o==="previous"?e.cycle(-1):o==="release"?e.release():e.home(),s.preventDefault(),e.wake())}),t.addEventListener("keyup",s=>{const r=$p.get(s.code);r&&this.keys.delete(r)}),t.addEventListener("blur",()=>this.keys.clear())}el;h;drag=[0,0];wheel=0;keys=new Set;press=null;busy(){return this.keys.size>0||this.press!==null}take(){const t={drag:this.drag,wheel:this.wheel,keys:new Set(this.keys)};return this.drag=[0,0],this.wheel=0,t}}const Fd="187",y1=0,Gp=1,_1=2,ol=1,b1=2,ao=3,Bs=0,Ve=1,pi=2,wr=0,Eo=1,Hp=2,Vp=3,Xp=4,S1=5,dr=100,w1=101,M1=102,E1=103,A1=104,T1=200,C1=201,R1=202,I1=203,Sx=204,wx=205,L1=206,P1=207,D1=208,N1=209,k1=210,F1=211,O1=212,U1=213,B1=214,du=0,fu=1,pu=2,Fo=3,mu=4,gu=5,xu=6,vu=7,Mx=0,z1=1,W1=2,ki=0,Ex=1,Ax=2,Tx=3,Cx=4,Rx=5,Ix=6,Lx=7,Px=300,Ir=301,Oo=302,Jc=303,jc=304,yu=1e3,Pi=1001,_u=1002,Ce=1003,$1=1004,ma=1005,yn=1006,Qc=1007,ss=1008,Cn=1009,Dx=1010,Nx=1011,Uo=1012,Od=1013,gi=1014,On=1015,xi=1016,Ud=1017,Bd=1018,Lr=1020,kx=35902,Fx=35899,Ox=1021,Ux=1022,Un=1023,cs=1026,rs=1027,zd=1028,Wd=1029,zs=1030,$d=1031,Gd=1033,al=33776,ll=33777,cl=33778,hl=33779,bu=35840,Su=35841,wu=35842,Mu=35843,Eu=36196,Au=37492,Tu=37496,Cu=37488,Ru=37489,Rl=37490,Iu=37491,Lu=37808,Pu=37809,Du=37810,Nu=37811,ku=37812,Fu=37813,Ou=37814,Uu=37815,Bu=37816,zu=37817,Wu=37818,$u=37819,Gu=37820,Hu=37821,Vu=36492,Xu=36494,qu=36495,Yu=36283,Ku=36284,Il=36285,Zu=36286,G1=3200,qp=0,H1=1,es="",Fn="srgb",Bo="srgb-linear",Ll="linear",de="srgb",th=7680,V1=519,X1=512,q1=513,Y1=514,Bx=515,K1=516,Z1=517,zx=518,Wx=519,J1=35044,j1=35048,Yp="300 es",Zn=2e3,Pl=2001;function Q1(n){for(let t=n.length-1;t>=0;--t)if(n[t]>=65535)return!0;return!1}function Dl(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function tE(){const n=Dl("canvas");return n.style.display="block",n}const Kp={};function Zp(...n){const t="THREE."+n.shift();console.log(t,...n)}function $x(n){const t=n[0];if(typeof t=="string"&&t.startsWith("TSL:")){const e=n[1];e&&e.isStackTrace?n[0]+=" "+e.getLocation():n[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return n}function Ft(...n){n=$x(n);const t="THREE."+n.shift();{const e=n[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...n)}}function ae(...n){n=$x(n);const t="THREE."+n.shift();{const e=n[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...n)}}function ul(...n){const t=n.join(" ");t in Kp||(Kp[t]=!0,Ft(...n))}function eE(n,t,e){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(t,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:i()}}setTimeout(r,e)})}const nE={[du]:du,[pu]:xu,[mu]:mu,[Fo]:gu,[fu]:fu,[xu]:pu,[vu]:vu,[gu]:Fo};class $s{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});const i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){const i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){const i=this._listeners;if(i===void 0)return;const s=i[t];if(s!==void 0){const r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){const e=this._listeners;if(e===void 0)return;const i=e[t.type];if(i!==void 0){t.target=this;const s=i.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,t);t.target=null}}}const cn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];let Jp=1234567;const Ao=Math.PI/180,zo=180/Math.PI;function Wr(){const n=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(cn[n&255]+cn[n>>8&255]+cn[n>>16&255]+cn[n>>24&255]+"-"+cn[t&255]+cn[t>>8&255]+"-"+cn[t>>16&15|64]+cn[t>>24&255]+"-"+cn[e&63|128]+cn[e>>8&255]+"-"+cn[e>>16&255]+cn[e>>24&255]+cn[i&255]+cn[i>>8&255]+cn[i>>16&255]+cn[i>>24&255]).toLowerCase()}function te(n,t,e){return Math.max(t,Math.min(e,n))}function Hd(n,t){return(n%t+t)%t}function iE(n,t,e,i,s){return i+(n-t)*(s-i)/(e-t)}function sE(n,t,e){return n!==t?(e-n)/(t-n):0}function To(n,t,e){return(1-e)*n+e*t}function rE(n,t,e,i){return To(n,t,1-Math.exp(-e*i))}function oE(n,t=1){return t-Math.abs(Hd(n,t*2)-t)}function aE(n,t,e){return n<=t?0:n>=e?1:(n=(n-t)/(e-t),n*n*(3-2*n))}function lE(n,t,e){return n<=t?0:n>=e?1:(n=(n-t)/(e-t),n*n*n*(n*(n*6-15)+10))}function cE(n,t){return n+Math.floor(Math.random()*(t-n+1))}function hE(n,t){return n+Math.random()*(t-n)}function uE(n){return n*(.5-Math.random())}function dE(n){n!==void 0&&(Jp=n);let t=Jp+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function fE(n){return n*Ao}function pE(n){return n*zo}function mE(n){return n>0&&Number.isInteger(n)&&2**Math.round(Math.log2(n))===n}function gE(n){return Math.pow(2,Math.ceil(Math.log(n)/Math.LN2))}function Gx(n){return Math.pow(2,Math.floor(Math.log(n)/Math.LN2))}function xE(n,t,e,i,s){const r=Math.cos,o=Math.sin,a=r(e/2),l=o(e/2),c=r((t+i)/2),h=o((t+i)/2),u=r((t-i)/2),d=o((t-i)/2),f=r((i-t)/2),p=o((i-t)/2);switch(s){case"XYX":n.set(a*h,l*u,l*d,a*c);break;case"YZY":n.set(l*d,a*h,l*u,a*c);break;case"ZXZ":n.set(l*u,l*d,a*h,a*c);break;case"XZX":n.set(a*h,l*p,l*f,a*c);break;case"YXY":n.set(l*f,a*h,l*p,a*c);break;case"ZYZ":n.set(l*p,l*f,a*h,a*c);break;default:Ft("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function Vd(n){switch(n.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Hx(n,t){if(t.constructor===Float32Array)return n;const e=Vd(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(n/e,-1)}function Vx(n,t){if(t.constructor===Float32Array)return n;const e=Vd(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(n*e)}const vE={DEG2RAD:Ao,RAD2DEG:zo,generateUUID:Wr,clamp:te,euclideanModulo:Hd,mapLinear:iE,inverseLerp:sE,lerp:To,damp:rE,pingpong:oE,smoothstep:aE,smootherstep:lE,randInt:cE,randFloat:hE,randFloatSpread:uE,seededRandom:dE,degToRad:fE,radToDeg:pE,isPowerOfTwo:mE,ceilPowerOfTwo:gE,floorPowerOfTwo:Gx,setQuaternionFromProperEuler:xE,normalize:Vx,denormalize:Hx};class $t{static{this.prototype.isVector2=!0}constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){const e=this.x,i=this.y,s=t.elements;return this.x=s[0]*e+s[3]*i+s[6],this.y=s[1]*e+s[4]*i+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=te(this.x,t.x,e.x),this.y=te(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=te(this.x,t,e),this.y=te(this.y,t,e),this}clampLength(t,e){const i=this.length();return this.divideScalar(i||1).multiplyScalar(te(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){const e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;const i=this.dot(t)/e;return Math.acos(te(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){const e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){const i=Math.cos(e),s=Math.sin(e),r=this.x-t.x,o=this.y-t.y;return this.x=r*i-o*s+t.x,this.y=r*s+o*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class yi{constructor(t=0,e=0,i=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=s}static slerpFlat(t,e,i,s,r,o,a){let l=i[s+0],c=i[s+1],h=i[s+2],u=i[s+3],d=r[o+0],f=r[o+1],p=r[o+2],v=r[o+3];if(u!==v||l!==d||c!==f||h!==p){let m=l*d+c*f+h*p+u*v;m<0&&(d=-d,f=-f,p=-p,v=-v,m=-m);let g=1-a;if(m<.9995){const _=Math.acos(m),E=Math.sin(_);g=Math.sin(g*_)/E,a=Math.sin(a*_)/E,l=l*g+d*a,c=c*g+f*a,h=h*g+p*a,u=u*g+v*a}else{l=l*g+d*a,c=c*g+f*a,h=h*g+p*a,u=u*g+v*a;const _=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=_,c*=_,h*=_,u*=_}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,i,s,r,o){const a=i[s],l=i[s+1],c=i[s+2],h=i[s+3],u=r[o],d=r[o+1],f=r[o+2],p=r[o+3];return t[e]=a*p+h*u+l*f-c*d,t[e+1]=l*p+h*d+c*u-a*f,t[e+2]=c*p+h*f+a*d-l*u,t[e+3]=h*p-a*u-l*d-c*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,s){return this._x=t,this._y=e,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){const i=t._x,s=t._y,r=t._z,o=t._order,a=Math.cos,l=Math.sin,c=a(i/2),h=a(s/2),u=a(r/2),d=l(i/2),f=l(s/2),p=l(r/2);switch(o){case"XYZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"YXZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"ZXY":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"ZYX":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"YZX":this._x=d*h*u+c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u-d*f*p;break;case"XZY":this._x=d*h*u-c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u+d*f*p;break;default:Ft("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){const i=e/2,s=Math.sin(i);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){const e=t.elements,i=e[0],s=e[4],r=e[8],o=e[1],a=e[5],l=e[9],c=e[2],h=e[6],u=e[10],d=i+a+u;if(d>0){const f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(o-s)*f}else if(i>a&&i>u){const f=2*Math.sqrt(1+i-a-u);this._w=(h-l)/f,this._x=.25*f,this._y=(s+o)/f,this._z=(r+c)/f}else if(a>u){const f=2*Math.sqrt(1+a-i-u);this._w=(r-c)/f,this._x=(s+o)/f,this._y=.25*f,this._z=(l+h)/f}else{const f=2*Math.sqrt(1+u-i-a);this._w=(o-s)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(te(this.dot(t),-1,1)))}rotateTowards(t,e){const i=this.angleTo(t);if(i===0)return this;const s=Math.min(1,e/i);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){const i=t._x,s=t._y,r=t._z,o=t._w,a=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+o*a+s*c-r*l,this._y=s*h+o*l+r*a-i*c,this._z=r*h+o*c+i*l-s*a,this._w=o*h-i*a-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,s=t._y,r=t._z,o=t._w,a=this.dot(t);a<0&&(i=-i,s=-s,r=-r,o=-o,a=-a);let l=1-e;if(a<.9995){const c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+o*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+o*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){const t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class W{static{this.prototype.isVector3=!0}constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(jp.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(jp.setFromAxisAngle(t,e))}applyMatrix3(t){const e=this.x,i=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*i+r[6]*s,this.y=r[1]*e+r[4]*i+r[7]*s,this.z=r[2]*e+r[5]*i+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){const e=this.x,i=this.y,s=this.z,r=t.elements,o=1/(r[3]*e+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*i+r[8]*s+r[12])*o,this.y=(r[1]*e+r[5]*i+r[9]*s+r[13])*o,this.z=(r[2]*e+r[6]*i+r[10]*s+r[14])*o,this}applyQuaternion(t){const e=this.x,i=this.y,s=this.z,r=t.x,o=t.y,a=t.z,l=t.w,c=2*(o*s-a*i),h=2*(a*e-r*s),u=2*(r*i-o*e);return this.x=e+l*c+o*u-a*h,this.y=i+l*h+a*c-r*u,this.z=s+l*u+r*h-o*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){const e=this.x,i=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*s,this.y=r[1]*e+r[5]*i+r[9]*s,this.z=r[2]*e+r[6]*i+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=te(this.x,t.x,e.x),this.y=te(this.y,t.y,e.y),this.z=te(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=te(this.x,t,e),this.y=te(this.y,t,e),this.z=te(this.z,t,e),this}clampLength(t,e){const i=this.length();return this.divideScalar(i||1).multiplyScalar(te(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){const i=t.x,s=t.y,r=t.z,o=e.x,a=e.y,l=e.z;return this.x=s*l-r*a,this.y=r*o-i*l,this.z=i*a-s*o,this}projectOnVector(t){const e=t.lengthSq();if(e===0)return this.set(0,0,0);const i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return eh.copy(this).projectOnVector(t),this.sub(eh)}reflect(t){return this.sub(eh.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){const e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;const i=this.dot(t)/e;return Math.acos(te(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){const e=this.x-t.x,i=this.y-t.y,s=this.z-t.z;return e*e+i*i+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){const s=Math.sin(e)*t;return this.x=s*Math.sin(i),this.y=Math.cos(e)*t,this.z=s*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){const e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){const e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}const eh=new W,jp=new yi;class zt{static{this.prototype.isMatrix3=!0}constructor(t,e,i,s,r,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,s,r,o,a,l,c)}set(t,e,i,s,r,o,a,l,c){const h=this.elements;return h[0]=t,h[1]=s,h[2]=a,h[3]=e,h[4]=r,h[5]=l,h[6]=i,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){const e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){const e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){const i=t.elements,s=e.elements,r=this.elements,o=i[0],a=i[3],l=i[6],c=i[1],h=i[4],u=i[7],d=i[2],f=i[5],p=i[8],v=s[0],m=s[3],g=s[6],_=s[1],E=s[4],w=s[7],T=s[2],M=s[5],x=s[8];return r[0]=o*v+a*_+l*T,r[3]=o*m+a*E+l*M,r[6]=o*g+a*w+l*x,r[1]=c*v+h*_+u*T,r[4]=c*m+h*E+u*M,r[7]=c*g+h*w+u*x,r[2]=d*v+f*_+p*T,r[5]=d*m+f*E+p*M,r[8]=d*g+f*w+p*x,this}multiplyScalar(t){const e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){const t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],o=t[4],a=t[5],l=t[6],c=t[7],h=t[8];return e*o*h-e*a*c-i*r*h+i*a*l+s*r*c-s*o*l}invert(){const t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],o=t[4],a=t[5],l=t[6],c=t[7],h=t[8],u=h*o-a*c,d=a*l-h*r,f=c*r-o*l,p=e*u+i*d+s*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);const v=1/p;return t[0]=u*v,t[1]=(s*c-h*i)*v,t[2]=(a*i-s*o)*v,t[3]=d*v,t[4]=(h*e-s*l)*v,t[5]=(s*r-a*e)*v,t[6]=f*v,t[7]=(i*l-c*e)*v,t[8]=(o*e-i*r)*v,this}transpose(){let t;const e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){const e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,s,r,o,a){const l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*o+c*a)+o+t,-s*c,s*l,-s*(-c*o+l*a)+a+e,0,0,1),this}scale(t,e){return ul("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(nh.makeScale(t,e)),this}rotate(t){return ul("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(nh.makeRotation(-t)),this}translate(t,e){return ul("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(nh.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){const e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){const e=this.elements,i=t.elements;for(let s=0;s<9;s++)if(e[s]!==i[s])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){const i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}}const nh=new zt,Qp=new zt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),tm=new zt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function yE(){const n={enabled:!0,workingColorSpace:Bo,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===de&&(s.r=Fi(s.r),s.g=Fi(s.g),s.b=Fi(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===de&&(s.r=Mr(s.r),s.g=Mr(s.g),s.b=Mr(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===es?Ll:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[o].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[Bo]:{primaries:t,whitePoint:i,transfer:Ll,toXYZ:Qp,fromXYZ:tm,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:Fn},outputColorSpaceConfig:{drawingBufferColorSpace:Fn}},[Fn]:{primaries:t,whitePoint:i,transfer:de,toXYZ:Qp,fromXYZ:tm,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:Fn}}}),n}const Qt=yE();function Fi(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function Mr(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}let qs;class _E{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{qs===void 0&&(qs=Dl("canvas")),qs.width=t.width,qs.height=t.height;const s=qs.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),i=qs}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){const e=Dl("canvas");e.width=t.width,e.height=t.height;const i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);const s=i.getImageData(0,0,t.width,t.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=Fi(r[o]/255)*255;return i.putImageData(s,0,0),e}else if(t.data){const e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(Fi(e[i]/255)*255):e[i]=Fi(e[i]);return{data:e,width:t.width,height:t.height}}else return Ft("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}}let bE=0;class Xd{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:bE++}),this.uuid=Wr(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){const e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){const e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];const i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(ih(s[o].image)):r.push(ih(s[o]))}else r=ih(s);i.url=r}return e||(t.images[this.uuid]=i),i}}function ih(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?_E.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(Ft("Texture: Unable to serialize Texture."),{})}let SE=0;const sh=new W;class vn extends $s{constructor(t=vn.DEFAULT_IMAGE,e=vn.DEFAULT_MAPPING,i=Pi,s=Pi,r=yn,o=ss,a=Un,l=Cn,c=vn.DEFAULT_ANISOTROPY,h=es){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:SE++}),this.uuid=Wr(),this.name="",this.source=new Xd(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new $t(0,0),this.repeat=new $t(1,1),this.center=new $t(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new zt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(sh).x}get height(){return this.source.getSize(sh).y}get depth(){return this.source.getSize(sh).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(const e in t){const i=t[e];if(i===void 0){Ft(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}const s=this[e];if(s===void 0){Ft(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[e]=i}}toJSON(t){const e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];const i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Px)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case yu:t.x=t.x-Math.floor(t.x);break;case Pi:t.x=t.x<0?0:1;break;case _u:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case yu:t.y=t.y-Math.floor(t.y);break;case Pi:t.y=t.y<0?0:1;break;case _u:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}}vn.DEFAULT_IMAGE=null;vn.DEFAULT_MAPPING=Px;vn.DEFAULT_ANISOTROPY=1;class be{static{this.prototype.isVector4=!0}constructor(t=0,e=0,i=0,s=1){this.x=t,this.y=e,this.z=i,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,s){return this.x=t,this.y=e,this.z=i,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){const e=this.x,i=this.y,s=this.z,r=this.w,o=t.elements;return this.x=o[0]*e+o[4]*i+o[8]*s+o[12]*r,this.y=o[1]*e+o[5]*i+o[9]*s+o[13]*r,this.z=o[2]*e+o[6]*i+o[10]*s+o[14]*r,this.w=o[3]*e+o[7]*i+o[11]*s+o[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);const e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,i,s,r;const l=t.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],p=l[9],v=l[2],m=l[6],g=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-v)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+v)<.1&&Math.abs(p+m)<.1&&Math.abs(c+f+g-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;const E=(c+1)/2,w=(f+1)/2,T=(g+1)/2,M=(h+d)/4,x=(u+v)/4,y=(p+m)/4;return E>w&&E>T?E<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(E),s=M/i,r=x/i):w>T?w<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(w),i=M/s,r=y/s):T<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(T),i=x/r,s=y/r),this.set(i,s,r,e),this}let _=Math.sqrt((m-p)*(m-p)+(u-v)*(u-v)+(d-h)*(d-h));return Math.abs(_)<.001&&(_=1),this.x=(m-p)/_,this.y=(u-v)/_,this.z=(d-h)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(t){const e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=te(this.x,t.x,e.x),this.y=te(this.y,t.y,e.y),this.z=te(this.z,t.z,e.z),this.w=te(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=te(this.x,t,e),this.y=te(this.y,t,e),this.z=te(this.z,t,e),this.w=te(this.w,t,e),this}clampLength(t,e){const i=this.length();return this.divideScalar(i||1).multiplyScalar(te(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class wE extends $s{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:yn,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new be(0,0,t,e),this.scissorTest=!1,this.viewport=new be(0,0,t,e),this.textures=[];const s=i.count;for(let r=0;r<s;r++)this.textures[r]=new vn({width:t,height:e,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){const e={minFilter:yn,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=t,this.textures[s].image.height=e,this.textures[s].image.depth=i,this.textures[s].isData3DTexture!==!0&&(this.textures[s].isArrayTexture=this.textures[s].image.depth>1);this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;const s=Object.assign({},t.textures[e].image);this.textures[e].source=new Xd(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){const e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class ni extends wE{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}}class Xx extends vn{constructor(t=null,e=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:s},this.magFilter=Ce,this.minFilter=Ce,this.wrapR=Pi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}}class ME extends vn{constructor(t=null,e=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:s},this.magFilter=Ce,this.minFilter=Ce,this.wrapR=Pi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}}class qt{static{this.prototype.isMatrix4=!0}constructor(t,e,i,s,r,o,a,l,c,h,u,d,f,p,v,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,s,r,o,a,l,c,h,u,d,f,p,v,m)}set(t,e,i,s,r,o,a,l,c,h,u,d,f,p,v,m){const g=this.elements;return g[0]=t,g[4]=e,g[8]=i,g[12]=s,g[1]=r,g[5]=o,g[9]=a,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=v,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new qt().fromArray(this.elements)}copy(t){const e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){const e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){const e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();const e=this.elements,i=t.elements,s=1/Ys.setFromMatrixColumn(t,0).length(),r=1/Ys.setFromMatrixColumn(t,1).length(),o=1/Ys.setFromMatrixColumn(t,2).length();return e[0]=i[0]*s,e[1]=i[1]*s,e[2]=i[2]*s,e[3]=0,e[4]=i[4]*r,e[5]=i[5]*r,e[6]=i[6]*r,e[7]=0,e[8]=i[8]*o,e[9]=i[9]*o,e[10]=i[10]*o,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){const e=this.elements,i=t.x,s=t.y,r=t.z,o=Math.cos(i),a=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(t.order==="XYZ"){const d=o*h,f=o*u,p=a*h,v=a*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=f+p*c,e[5]=d-v*c,e[9]=-a*l,e[2]=v-d*c,e[6]=p+f*c,e[10]=o*l}else if(t.order==="YXZ"){const d=l*h,f=l*u,p=c*h,v=c*u;e[0]=d+v*a,e[4]=p*a-f,e[8]=o*c,e[1]=o*u,e[5]=o*h,e[9]=-a,e[2]=f*a-p,e[6]=v+d*a,e[10]=o*l}else if(t.order==="ZXY"){const d=l*h,f=l*u,p=c*h,v=c*u;e[0]=d-v*a,e[4]=-o*u,e[8]=p+f*a,e[1]=f+p*a,e[5]=o*h,e[9]=v-d*a,e[2]=-o*c,e[6]=a,e[10]=o*l}else if(t.order==="ZYX"){const d=o*h,f=o*u,p=a*h,v=a*u;e[0]=l*h,e[4]=p*c-f,e[8]=d*c+v,e[1]=l*u,e[5]=v*c+d,e[9]=f*c-p,e[2]=-c,e[6]=a*l,e[10]=o*l}else if(t.order==="YZX"){const d=o*l,f=o*c,p=a*l,v=a*c;e[0]=l*h,e[4]=v-d*u,e[8]=p*u+f,e[1]=u,e[5]=o*h,e[9]=-a*h,e[2]=-c*h,e[6]=f*u+p,e[10]=d-v*u}else if(t.order==="XZY"){const d=o*l,f=o*c,p=a*l,v=a*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=d*u+v,e[5]=o*h,e[9]=f*u-p,e[2]=p*u-f,e[6]=a*h,e[10]=v*u+d}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(EE,t,AE)}lookAt(t,e,i){const s=this.elements;return wn.subVectors(t,e),wn.lengthSq()===0&&(wn.z=1),wn.normalize(),Hi.crossVectors(i,wn),Hi.lengthSq()===0&&(Math.abs(i.z)===1?wn.x+=1e-4:wn.z+=1e-4,wn.normalize(),Hi.crossVectors(i,wn)),Hi.normalize(),ga.crossVectors(wn,Hi),s[0]=Hi.x,s[4]=ga.x,s[8]=wn.x,s[1]=Hi.y,s[5]=ga.y,s[9]=wn.y,s[2]=Hi.z,s[6]=ga.z,s[10]=wn.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){const i=t.elements,s=e.elements,r=this.elements,o=i[0],a=i[4],l=i[8],c=i[12],h=i[1],u=i[5],d=i[9],f=i[13],p=i[2],v=i[6],m=i[10],g=i[14],_=i[3],E=i[7],w=i[11],T=i[15],M=s[0],x=s[4],y=s[8],R=s[12],C=s[1],I=s[5],L=s[9],D=s[13],P=s[2],B=s[6],H=s[10],z=s[14],et=s[3],X=s[7],q=s[11],Z=s[15];return r[0]=o*M+a*C+l*P+c*et,r[4]=o*x+a*I+l*B+c*X,r[8]=o*y+a*L+l*H+c*q,r[12]=o*R+a*D+l*z+c*Z,r[1]=h*M+u*C+d*P+f*et,r[5]=h*x+u*I+d*B+f*X,r[9]=h*y+u*L+d*H+f*q,r[13]=h*R+u*D+d*z+f*Z,r[2]=p*M+v*C+m*P+g*et,r[6]=p*x+v*I+m*B+g*X,r[10]=p*y+v*L+m*H+g*q,r[14]=p*R+v*D+m*z+g*Z,r[3]=_*M+E*C+w*P+T*et,r[7]=_*x+E*I+w*B+T*X,r[11]=_*y+E*L+w*H+T*q,r[15]=_*R+E*D+w*z+T*Z,this}multiplyScalar(t){const e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){const t=this.elements,e=t[0],i=t[4],s=t[8],r=t[12],o=t[1],a=t[5],l=t[9],c=t[13],h=t[2],u=t[6],d=t[10],f=t[14],p=t[3],v=t[7],m=t[11],g=t[15],_=l*f-c*d,E=a*f-c*u,w=a*d-l*u,T=o*f-c*h,M=o*d-l*h,x=o*u-a*h;return e*(v*_-m*E+g*w)-i*(p*_-m*T+g*M)+s*(p*E-v*T+g*x)-r*(p*w-v*M+m*x)}determinantAffine(){const t=this.elements,e=t[0],i=t[4],s=t[8],r=t[1],o=t[5],a=t[9],l=t[2],c=t[6],h=t[10];return e*(o*h-a*c)-i*(r*h-a*l)+s*(r*c-o*l)}transpose(){const t=this.elements;let e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){const s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=i),this}invert(){const t=this.elements,e=t[0],i=t[1],s=t[2],r=t[3],o=t[4],a=t[5],l=t[6],c=t[7],h=t[8],u=t[9],d=t[10],f=t[11],p=t[12],v=t[13],m=t[14],g=t[15],_=e*a-i*o,E=e*l-s*o,w=e*c-r*o,T=i*l-s*a,M=i*c-r*a,x=s*c-r*l,y=h*v-u*p,R=h*m-d*p,C=h*g-f*p,I=u*m-d*v,L=u*g-f*v,D=d*g-f*m,P=_*D-E*L+w*I+T*C-M*R+x*y;if(P===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const B=1/P;return t[0]=(a*D-l*L+c*I)*B,t[1]=(s*L-i*D-r*I)*B,t[2]=(v*x-m*M+g*T)*B,t[3]=(d*M-u*x-f*T)*B,t[4]=(l*C-o*D-c*R)*B,t[5]=(e*D-s*C+r*R)*B,t[6]=(m*w-p*x-g*E)*B,t[7]=(h*x-d*w+f*E)*B,t[8]=(o*L-a*C+c*y)*B,t[9]=(i*C-e*L-r*y)*B,t[10]=(p*M-v*w+g*_)*B,t[11]=(u*w-h*M-f*_)*B,t[12]=(a*R-o*I-l*y)*B,t[13]=(e*I-i*R+s*y)*B,t[14]=(v*E-p*T-m*_)*B,t[15]=(h*T-u*E+d*_)*B,this}scale(t){const e=this.elements,i=t.x,s=t.y,r=t.z;return e[0]*=i,e[4]*=s,e[8]*=r,e[1]*=i,e[5]*=s,e[9]*=r,e[2]*=i,e[6]*=s,e[10]*=r,e[3]*=i,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){const t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,s))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){const e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){const e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){const e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){const i=Math.cos(e),s=Math.sin(e),r=1-i,o=t.x,a=t.y,l=t.z,c=r*o,h=r*a;return this.set(c*o+i,c*a-s*l,c*l+s*a,0,c*a+s*l,h*a+i,h*l-s*o,0,c*l-s*a,h*l+s*o,r*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,s,r,o){return this.set(1,i,r,0,t,1,o,0,e,s,1,0,0,0,0,1),this}compose(t,e,i){const s=this.elements,r=e._x,o=e._y,a=e._z,l=e._w,c=r+r,h=o+o,u=a+a,d=r*c,f=r*h,p=r*u,v=o*h,m=o*u,g=a*u,_=l*c,E=l*h,w=l*u,T=i.x,M=i.y,x=i.z;return s[0]=(1-(v+g))*T,s[1]=(f+w)*T,s[2]=(p-E)*T,s[3]=0,s[4]=(f-w)*M,s[5]=(1-(d+g))*M,s[6]=(m+_)*M,s[7]=0,s[8]=(p+E)*x,s[9]=(m-_)*x,s[10]=(1-(d+v))*x,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,i){const s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];const r=this.determinantAffine();if(r===0)return i.set(1,1,1),e.identity(),this;let o=Ys.set(s[0],s[1],s[2]).length();const a=Ys.set(s[4],s[5],s[6]).length(),l=Ys.set(s[8],s[9],s[10]).length();r<0&&(o=-o),Wn.copy(this);const c=1/o,h=1/a,u=1/l;return Wn.elements[0]*=c,Wn.elements[1]*=c,Wn.elements[2]*=c,Wn.elements[4]*=h,Wn.elements[5]*=h,Wn.elements[6]*=h,Wn.elements[8]*=u,Wn.elements[9]*=u,Wn.elements[10]*=u,e.setFromRotationMatrix(Wn),i.x=o,i.y=a,i.z=l,this}makePerspective(t,e,i,s,r,o,a=Zn,l=!1){const c=this.elements,h=2*r/(e-t),u=2*r/(i-s),d=(e+t)/(e-t),f=(i+s)/(i-s);let p,v;if(l)p=r/(o-r),v=o*r/(o-r);else if(a===Zn)p=-(o+r)/(o-r),v=-2*o*r/(o-r);else if(a===Pl)p=-o/(o-r),v=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=v,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,s,r,o,a=Zn,l=!1){const c=this.elements,h=2/(e-t),u=2/(i-s),d=-(e+t)/(e-t),f=-(i+s)/(i-s);let p,v;if(l)p=1/(o-r),v=o/(o-r);else if(a===Zn)p=-2/(o-r),v=-(o+r)/(o-r);else if(a===Pl)p=-1/(o-r),v=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=v,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){const e=this.elements,i=t.elements;for(let s=0;s<16;s++)if(e[s]!==i[s])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){const i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}}const Ys=new W,Wn=new qt,EE=new W(0,0,0),AE=new W(1,1,1),Hi=new W,ga=new W,wn=new W,em=new qt,nm=new yi;class hs{constructor(t=0,e=0,i=0,s=hs.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,s=this._order){return this._x=t,this._y=e,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){const s=t.elements,r=s[0],o=s[4],a=s[8],l=s[1],c=s[5],h=s[9],u=s[2],d=s[6],f=s[10];switch(e){case"XYZ":this._y=Math.asin(te(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-te(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(te(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-te(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(te(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-te(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:Ft("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return em.makeRotationFromQuaternion(t),this.setFromRotationMatrix(em,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return nm.setFromEuler(this),this.setFromQuaternion(nm,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}hs.DEFAULT_ORDER="XYZ";class qx{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}}let TE=0;const im=new W,Ks=new yi,Si=new qt,xa=new W,Yr=new W,CE=new W,RE=new yi,sm=new W(1,0,0),rm=new W(0,1,0),om=new W(0,0,1),am={type:"added"},IE={type:"removed"},Zs={type:"childadded",child:null},rh={type:"childremoved",child:null};class Sn extends $s{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:TE++}),this.uuid=Wr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=Sn.DEFAULT_UP.clone();const t=new W,e=new hs,i=new yi,s=new W(1,1,1);function r(){i.setFromEuler(e,!1)}function o(){e.setFromQuaternion(i,void 0,!1)}e._onChange(r),i._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new qt},normalMatrix:{value:new zt}}),this.matrix=new qt,this.matrixWorld=new qt,this.matrixAutoUpdate=Sn.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=Sn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new qx,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Ks.setFromAxisAngle(t,e),this.quaternion.multiply(Ks),this}rotateOnWorldAxis(t,e){return Ks.setFromAxisAngle(t,e),this.quaternion.premultiply(Ks),this}rotateX(t){return this.rotateOnAxis(sm,t)}rotateY(t){return this.rotateOnAxis(rm,t)}rotateZ(t){return this.rotateOnAxis(om,t)}translateOnAxis(t,e){return im.copy(t).applyQuaternion(this.quaternion),this.position.add(im.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(sm,t)}translateY(t){return this.translateOnAxis(rm,t)}translateZ(t){return this.translateOnAxis(om,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Si.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?xa.copy(t):xa.set(t,e,i);const s=this.parent;this.updateWorldMatrix(!0,!1),Yr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Si.lookAt(Yr,xa,this.up):Si.lookAt(xa,Yr,this.up),this.quaternion.setFromRotationMatrix(Si),s&&(Si.extractRotation(s.matrixWorld),Ks.setFromRotationMatrix(Si),this.quaternion.premultiply(Ks.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(ae("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(am),Zs.child=t,this.dispatchEvent(Zs),Zs.child=null):ae("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}const e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(IE),rh.child=t,this.dispatchEvent(rh),rh.child=null),this}removeFromParent(){const t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Si.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Si.multiply(t.parent.matrixWorld)),t.applyMatrix4(Si),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(am),Zs.child=t,this.dispatchEvent(Zs),Zs.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,s=this.children.length;i<s;i++){const o=this.children[i].getObjectByProperty(t,e);if(o!==void 0)return o}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);const s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Yr,t,CE),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Yr,RE,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);const e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);const e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);const e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].traverseVisible(t)}traverseAncestors(t){const e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);const t=this.pivot;if(t!==null){const e=t.x,i=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*i-r[8]*s,r[13]+=i-r[1]*e-r[5]*i-r[9]*s,r[14]+=s-r[2]*e-r[6]*i-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);const e=this.children;for(let i=0,s=e.length;i<s;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){const s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){const r=this.children;for(let o=0,a=r.length;o<a;o++)r[o].updateWorldMatrix(!1,!0,i)}}toJSON(t){const e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});const s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);const a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){const l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){const u=l[c];r(t.shapes,u)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(t.materials,this.material[l]));s.material=a}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){const l=this.animations[a];s.animations.push(r(t.animations,l))}}if(e){const a=o(t.geometries),l=o(t.materials),c=o(t.textures),h=o(t.images),u=o(t.shapes),d=o(t.skeletons),f=o(t.animations),p=o(t.nodes);a.length>0&&(i.geometries=a),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),d.length>0&&(i.skeletons=d),f.length>0&&(i.animations=f),p.length>0&&(i.nodes=p)}return i.object=s,i;function o(a){const l=[];for(const c in a){const h=a[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){const s=t.children[i];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}}Sn.DEFAULT_UP=new W(0,1,0);Sn.DEFAULT_MATRIX_AUTO_UPDATE=!0;Sn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;class $e extends Sn{constructor(){super(),this.isGroup=!0,this.type="Group"}}const LE={type:"move"};class oh{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new $e,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new $e,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new W,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new W),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new $e,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new W,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new W,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){const e=this._hand;if(e)for(const i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let s=null,r=null,o=null;const a=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){o=!0;for(const v of t.hand.values()){const m=e.getJointPose(v,i),g=this._getHandJoint(c,v);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}const h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,p=.005;c.inputState.pinching&&d>f+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&d<=f-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));a!==null&&(s=e.getPose(t.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(LE)))}return a!==null&&(a.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){const i=new $e;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}}const Yx={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Vi={h:0,s:0,l:0},va={h:0,s:0,l:0};function ah(n,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?n+(t-n)*6*e:e<1/2?t:e<2/3?n+(t-n)*6*(2/3-e):n}class re{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){const s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=Fn){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,Qt.colorSpaceToWorking(this,e),this}setRGB(t,e,i,s=Qt.workingColorSpace){return this.r=t,this.g=e,this.b=i,Qt.colorSpaceToWorking(this,s),this}setHSL(t,e,i,s=Qt.workingColorSpace){if(t=Hd(t,1),e=te(e,0,1),i=te(i,0,1),e===0)this.r=this.g=this.b=i;else{const r=i<=.5?i*(1+e):i+e-i*e,o=2*i-r;this.r=ah(o,r,t+1/3),this.g=ah(o,r,t),this.b=ah(o,r,t-1/3)}return Qt.colorSpaceToWorking(this,s),this}setStyle(t,e=Fn){function i(r){r!==void 0&&parseFloat(r)<1&&Ft("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r;const o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Ft("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){const r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(o===6)return this.setHex(parseInt(r,16),e);Ft("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=Fn){const i=Yx[t.toLowerCase()];return i!==void 0?this.setHex(i,e):Ft("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Fi(t.r),this.g=Fi(t.g),this.b=Fi(t.b),this}copyLinearToSRGB(t){return this.r=Mr(t.r),this.g=Mr(t.g),this.b=Mr(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=Fn){return Qt.workingToColorSpace(hn.copy(this),t),Math.round(te(hn.r*255,0,255))*65536+Math.round(te(hn.g*255,0,255))*256+Math.round(te(hn.b*255,0,255))}getHexString(t=Fn){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=Qt.workingColorSpace){Qt.workingToColorSpace(hn.copy(this),e);const i=hn.r,s=hn.g,r=hn.b,o=Math.max(i,s,r),a=Math.min(i,s,r);let l,c;const h=(a+o)/2;if(a===o)l=0,c=0;else{const u=o-a;switch(c=h<=.5?u/(o+a):u/(2-o-a),o){case i:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-i)/u+2;break;case r:l=(i-s)/u+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=Qt.workingColorSpace){return Qt.workingToColorSpace(hn.copy(this),e),t.r=hn.r,t.g=hn.g,t.b=hn.b,t}getStyle(t=Fn){Qt.workingToColorSpace(hn.copy(this),t);const e=hn.r,i=hn.g,s=hn.b;return t!==Fn?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(t,e,i){return this.getHSL(Vi),this.setHSL(Vi.h+t,Vi.s+e,Vi.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(Vi),t.getHSL(va);const i=To(Vi.h,va.h,e),s=To(Vi.s,va.s,e),r=To(Vi.l,va.l,e);return this.setHSL(i,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){const e=this.r,i=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*i+r[6]*s,this.g=r[1]*e+r[4]*i+r[7]*s,this.b=r[2]*e+r[5]*i+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const hn=new re;re.NAMES=Yx;class Ju extends Sn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new hs,this.environmentIntensity=1,this.environmentRotation=new hs,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){const e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}}const $n=new W,wi=new W,lh=new W,Mi=new W,Js=new W,js=new W,lm=new W,ch=new W,hh=new W,uh=new W,dh=new be,fh=new be,ph=new be;class Yn{constructor(t=new W,e=new W,i=new W){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,s){s.subVectors(i,e),$n.subVectors(t,e),s.cross($n);const r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,i,s,r){$n.subVectors(s,e),wi.subVectors(i,e),lh.subVectors(t,e);const o=$n.dot($n),a=$n.dot(wi),l=$n.dot(lh),c=wi.dot(wi),h=wi.dot(lh),u=o*c-a*a;if(u===0)return r.set(0,0,0),null;const d=1/u,f=(c*l-a*h)*d,p=(o*h-a*l)*d;return r.set(1-f-p,p,f)}static containsPoint(t,e,i,s){return this.getBarycoord(t,e,i,s,Mi)===null?!1:Mi.x>=0&&Mi.y>=0&&Mi.x+Mi.y<=1}static getInterpolation(t,e,i,s,r,o,a,l){return this.getBarycoord(t,e,i,s,Mi)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Mi.x),l.addScaledVector(o,Mi.y),l.addScaledVector(a,Mi.z),l)}static getInterpolatedAttribute(t,e,i,s,r,o){return dh.setScalar(0),fh.setScalar(0),ph.setScalar(0),dh.fromBufferAttribute(t,e),fh.fromBufferAttribute(t,i),ph.fromBufferAttribute(t,s),o.setScalar(0),o.addScaledVector(dh,r.x),o.addScaledVector(fh,r.y),o.addScaledVector(ph,r.z),o}static isFrontFacing(t,e,i,s){return $n.subVectors(i,e),wi.subVectors(t,e),$n.cross(wi).dot(s)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,s){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,i,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return $n.subVectors(this.c,this.b),wi.subVectors(this.a,this.b),$n.cross(wi).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return Yn.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return Yn.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,s,r){return Yn.getInterpolation(t,this.a,this.b,this.c,e,i,s,r)}containsPoint(t){return Yn.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return Yn.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){const i=this.a,s=this.b,r=this.c;let o,a;Js.subVectors(s,i),js.subVectors(r,i),ch.subVectors(t,i);const l=Js.dot(ch),c=js.dot(ch);if(l<=0&&c<=0)return e.copy(i);hh.subVectors(t,s);const h=Js.dot(hh),u=js.dot(hh);if(h>=0&&u<=h)return e.copy(s);const d=l*u-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return o=l/(l-h),e.copy(i).addScaledVector(Js,o);uh.subVectors(t,r);const f=Js.dot(uh),p=js.dot(uh);if(p>=0&&f<=p)return e.copy(r);const v=f*c-l*p;if(v<=0&&c>=0&&p<=0)return a=c/(c-p),e.copy(i).addScaledVector(js,a);const m=h*p-f*u;if(m<=0&&u-h>=0&&f-p>=0)return lm.subVectors(r,s),a=(u-h)/(u-h+(f-p)),e.copy(s).addScaledVector(lm,a);const g=1/(m+v+d);return o=v*g,a=d*g,e.copy(i).addScaledVector(Js,o).addScaledVector(js,a)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}}class Gs{constructor(t=new W(1/0,1/0,1/0),e=new W(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Gn.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Gn.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){const i=Gn.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);const i=t.geometry;if(i!==void 0){const r=i.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let o=0,a=r.count;o<a;o++)t.isMesh===!0?t.getVertexPosition(o,Gn):Gn.fromBufferAttribute(r,o),Gn.applyMatrix4(t.matrixWorld),this.expandByPoint(Gn);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),ya.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),ya.copy(i.boundingBox)),ya.applyMatrix4(t.matrixWorld),this.union(ya)}const s=t.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Gn),Gn.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(Kr),_a.subVectors(this.max,Kr),Qs.subVectors(t.a,Kr),tr.subVectors(t.b,Kr),er.subVectors(t.c,Kr),Xi.subVectors(tr,Qs),qi.subVectors(er,tr),xs.subVectors(Qs,er);let e=[0,-Xi.z,Xi.y,0,-qi.z,qi.y,0,-xs.z,xs.y,Xi.z,0,-Xi.x,qi.z,0,-qi.x,xs.z,0,-xs.x,-Xi.y,Xi.x,0,-qi.y,qi.x,0,-xs.y,xs.x,0];return!mh(e,Qs,tr,er,_a)||(e=[1,0,0,0,1,0,0,0,1],!mh(e,Qs,tr,er,_a))?!1:(ba.crossVectors(Xi,qi),e=[ba.x,ba.y,ba.z],mh(e,Qs,tr,er,_a))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Gn).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Gn).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Ei[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Ei[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Ei[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Ei[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Ei[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Ei[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Ei[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Ei[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Ei),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}}const Ei=[new W,new W,new W,new W,new W,new W,new W,new W],Gn=new W,ya=new Gs,Qs=new W,tr=new W,er=new W,Xi=new W,qi=new W,xs=new W,Kr=new W,_a=new W,ba=new W,vs=new W;function mh(n,t,e,i,s){for(let r=0,o=n.length-3;r<=o;r+=3){vs.fromArray(n,r);const a=s.x*Math.abs(vs.x)+s.y*Math.abs(vs.y)+s.z*Math.abs(vs.z),l=t.dot(vs),c=e.dot(vs),h=i.dot(vs);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}const Ne=new W,Sa=new $t;let PE=0;class Oi extends $s{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:PE++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=J1,this.updateRanges=[],this.gpuType=On,this.version=0,this._normalizationScale=t!==void 0?Vd(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[i+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)Sa.fromBufferAttribute(this,e),Sa.applyMatrix3(t),this.setXY(e,Sa.x,Sa.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)Ne.fromBufferAttribute(this,e),Ne.applyMatrix3(t),this.setXYZ(e,Ne.x,Ne.y,Ne.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)Ne.fromBufferAttribute(this,e),Ne.applyMatrix4(t),this.setXYZ(e,Ne.x,Ne.y,Ne.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)Ne.fromBufferAttribute(this,e),Ne.applyNormalMatrix(t),this.setXYZ(e,Ne.x,Ne.y,Ne.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)Ne.fromBufferAttribute(this,e),Ne.transformDirection(t),this.setXYZ(e,Ne.x,Ne.y,Ne.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=s,this}setXYZW(t,e,i,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){const e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Hx(t,this.array)}_normalize(t){const e=this._normalizationScale;return e!==void 0?Math.round(t*e):Vx(t,this.array)}}class Kx extends Oi{constructor(t,e,i){super(new Uint16Array(t),e,i)}}class Zx extends Oi{constructor(t,e,i){super(new Uint32Array(t),e,i)}}class ye extends Oi{constructor(t,e,i){super(new Float32Array(t),e,i)}}const DE=new Gs,Zr=new W,gh=new W;class ds{constructor(t=new W,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){const i=this.center;e!==void 0?i.copy(e):DE.setFromPoints(t).getCenter(i);let s=0;for(let r=0,o=t.length;r<o;r++)s=Math.max(s,i.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){const e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){const i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Zr.subVectors(t,this.center);const e=Zr.lengthSq();if(e>this.radius*this.radius){const i=Math.sqrt(e),s=(i-this.radius)*.5;this.center.addScaledVector(Zr,s/i),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(gh.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Zr.copy(t.center).add(gh)),this.expandByPoint(Zr.copy(t.center).sub(gh))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}}let NE=0;const Pn=new qt,xh=new Sn,nr=new W,Mn=new Gs,Jr=new Gs,Qe=new W;class en extends $s{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:NE++}),this.uuid=Wr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Q1(t)?Zx:Kx)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){const e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);const i=this.attributes.normal;if(i!==void 0){const r=new zt().getNormalMatrix(t);i.applyNormalMatrix(r),i.needsUpdate=!0}const s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Pn.makeRotationFromQuaternion(t),this.applyMatrix4(Pn),this}rotateX(t){return Pn.makeRotationX(t),this.applyMatrix4(Pn),this}rotateY(t){return Pn.makeRotationY(t),this.applyMatrix4(Pn),this}rotateZ(t){return Pn.makeRotationZ(t),this.applyMatrix4(Pn),this}translate(t,e,i){return Pn.makeTranslation(t,e,i),this.applyMatrix4(Pn),this}scale(t,e,i){return Pn.makeScale(t,e,i),this.applyMatrix4(Pn),this}lookAt(t){return xh.lookAt(t),xh.updateMatrix(),this.applyMatrix4(xh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(nr).negate(),this.translate(nr.x,nr.y,nr.z),this}setFromPoints(t){const e=this.getAttribute("position");if(e===void 0){const i=[];for(let s=0,r=t.length;s<r;s++){const o=t[s];i.push(o.x,o.y,o.z||0)}this.setAttribute("position",new ye(i,3))}else{const i=Math.min(t.length,e.count);for(let s=0;s<i;s++){const r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Ft("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Gs);const t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){ae("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new W(-1/0,-1/0,-1/0),new W(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,s=e.length;i<s;i++){const r=e[i];Mn.setFromBufferAttribute(r),this.morphTargetsRelative?(Qe.addVectors(this.boundingBox.min,Mn.min),this.boundingBox.expandByPoint(Qe),Qe.addVectors(this.boundingBox.max,Mn.max),this.boundingBox.expandByPoint(Qe)):(this.boundingBox.expandByPoint(Mn.min),this.boundingBox.expandByPoint(Mn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&ae('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ds);const t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){ae("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new W,1/0);return}if(t){const i=this.boundingSphere.center;if(Mn.setFromBufferAttribute(t),e)for(let r=0,o=e.length;r<o;r++){const a=e[r];Jr.setFromBufferAttribute(a),this.morphTargetsRelative?(Qe.addVectors(Mn.min,Jr.min),Mn.expandByPoint(Qe),Qe.addVectors(Mn.max,Jr.max),Mn.expandByPoint(Qe)):(Mn.expandByPoint(Jr.min),Mn.expandByPoint(Jr.max))}Mn.getCenter(i);let s=0;for(let r=0,o=t.count;r<o;r++)Qe.fromBufferAttribute(t,r),s=Math.max(s,i.distanceToSquared(Qe));if(e)for(let r=0,o=e.length;r<o;r++){const a=e[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Qe.fromBufferAttribute(a,c),l&&(nr.fromBufferAttribute(t,c),Qe.add(nr)),s=Math.max(s,i.distanceToSquared(Qe))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&ae('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){ae("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const i=e.position,s=e.normal,r=e.uv;let o=this.getAttribute("tangent");(o===void 0||o.count!==i.count)&&(o=new Oi(new Float32Array(4*i.count),4),this.setAttribute("tangent",o));const a=[],l=[],c=new Uint8Array(i.count);for(let R=0;R<i.count;R++)a[R]=new W,l[R]=new W;const h=new W,u=new W,d=new W,f=new $t,p=new $t,v=new $t,m=new W,g=new W;function _(R,C,I){c[R]=c[C]=c[I]=1,h.fromBufferAttribute(i,R),u.fromBufferAttribute(i,C),d.fromBufferAttribute(i,I),f.fromBufferAttribute(r,R),p.fromBufferAttribute(r,C),v.fromBufferAttribute(r,I),u.sub(h),d.sub(h),p.sub(f),v.sub(f);const L=1/(p.x*v.y-v.x*p.y);isFinite(L)&&(m.copy(u).multiplyScalar(v.y).addScaledVector(d,-p.y).multiplyScalar(L),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-v.x).multiplyScalar(L),a[R].add(m),a[C].add(m),a[I].add(m),l[R].add(g),l[C].add(g),l[I].add(g))}let E=this.groups;E.length===0&&(E=[{start:0,count:t.count}]);for(let R=0,C=E.length;R<C;++R){const I=E[R],L=I.start,D=I.count;for(let P=L,B=L+D;P<B;P+=3)_(t.getX(P+0),t.getX(P+1),t.getX(P+2))}const w=new W,T=new W,M=new W,x=new W;function y(R){M.fromBufferAttribute(s,R),x.copy(M);const C=a[R];w.copy(C),w.sub(M.multiplyScalar(M.dot(C))).normalize(),T.crossVectors(x,C);const L=T.dot(l[R])<0?-1:1;o.setXYZW(R,w.x,w.y,w.z,L)}for(let R=0,C=i.count;R<C;++R)c[R]&&y(R);this._transformed=!0}computeVertexNormals(){const t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new Oi(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let d=0,f=i.count;d<f;d++)i.setXYZ(d,0,0,0);const s=new W,r=new W,o=new W,a=new W,l=new W,c=new W,h=new W,u=new W;if(t)for(let d=0,f=t.count;d<f;d+=3){const p=t.getX(d+0),v=t.getX(d+1),m=t.getX(d+2);s.fromBufferAttribute(e,p),r.fromBufferAttribute(e,v),o.fromBufferAttribute(e,m),h.subVectors(o,r),u.subVectors(s,r),h.cross(u),a.fromBufferAttribute(i,p),l.fromBufferAttribute(i,v),c.fromBufferAttribute(i,m),a.add(h),l.add(h),c.add(h),i.setXYZ(p,a.x,a.y,a.z),i.setXYZ(v,l.x,l.y,l.z),i.setXYZ(m,c.x,c.y,c.z)}else for(let d=0,f=e.count;d<f;d+=3)s.fromBufferAttribute(e,d+0),r.fromBufferAttribute(e,d+1),o.fromBufferAttribute(e,d+2),h.subVectors(o,r),u.subVectors(s,r),h.cross(u),i.setXYZ(d+0,h.x,h.y,h.z),i.setXYZ(d+1,h.x,h.y,h.z),i.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){const t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)Qe.fromBufferAttribute(t,e),Qe.normalize(),t.setXYZ(e,Qe.x,Qe.y,Qe.z)}toNonIndexed(){function t(a,l){const c=a.array,h=a.itemSize,u=a.normalized,d=new c.constructor(l.length*h);let f=0,p=0;for(let v=0,m=l.length;v<m;v++){a.isInterleavedBufferAttribute?f=l[v]*a.data.stride+a.offset:f=l[v]*h;for(let g=0;g<h;g++)d[p++]=c[f++]}return new Oi(d,h,u)}if(this.index===null)return Ft("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const e=new en,i=this.index.array,s=this.attributes;for(const a in s){const l=s[a],c=t(l,i);e.setAttribute(a,c)}const r=this.morphAttributes;for(const a in r){const l=[],c=r[a];for(let h=0,u=c.length;h<u;h++){const d=c[h],f=t(d,i);l.push(f)}e.morphAttributes[a]=l}e.morphTargetsRelative=this.morphTargetsRelative;const o=this.groups;for(let a=0,l=o.length;a<l;a++){const c=o[a];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){const t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){const l=this.parameters;for(const c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};const e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});const i=this.attributes;for(const l in i){const c=i[l];t.data.attributes[l]=c.toJSON(t.data)}const s={};let r=!1;for(const l in this.morphAttributes){const c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){const f=c[u];h.push(f.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);const o=this.groups;o.length>0&&(t.data.groups=JSON.parse(JSON.stringify(o)));const a=this.boundingSphere;return a!==null&&(t.data.boundingSphere=a.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const e={};this.name=t.name;const i=t.index;i!==null&&this.setIndex(i.clone());const s=t.attributes;for(const c in s){const h=s[c];this.setAttribute(c,h.clone(e))}const r=t.morphAttributes;for(const c in r){const h=[],u=r[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;const o=t.groups;for(let c=0,h=o.length;c<h;c++){const u=o[c];this.addGroup(u.start,u.count,u.materialIndex)}const a=t.boundingBox;a!==null&&(this.boundingBox=a.clone());const l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}const vh=new W,kE=new W,FE=new zt;class ji{constructor(t=new W(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,s){return this.normal.set(t,e,i),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){const s=vh.subVectors(i,e).cross(kE.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){const t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){const s=t.delta(vh),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;const o=-(t.start.dot(this.normal)+this.constant)/r;return i===!0&&(o<0||o>1)?null:e.copy(t.start).addScaledVector(s,o)}intersectsLine(t){const e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){const i=e||FE.getNormalMatrix(t),s=this.coplanarPoint(vh).applyMatrix4(t),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}}let OE=0;class Ko extends $s{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:OE++}),this.uuid=Wr(),this.name="",this.type="Material",this.blending=Eo,this.side=Bs,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Sx,this.blendDst=wx,this.blendEquation=dr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new re(0,0,0),this.blendAlpha=0,this.depthFunc=Fo,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=V1,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=th,this.stencilZFail=th,this.stencilZPass=th,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(const e in t){const i=t[e];if(i===void 0){Ft(`Material: parameter '${e}' has value of undefined.`);continue}const s=this[e];if(s===void 0){Ft(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector2&&i&&i.isVector2||s&&s.isEuler&&i&&i.isEuler||s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[e]=i}}toJSON(t){const e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});const i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){const o=[];for(const a in r){const l=r[a];delete l.metadata,o.push(l)}return o}if(e){const r=s(t.textures),o=s(t.images);r.length>0&&(i.textures=r),o.length>0&&(i.images=o)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new re().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new ji().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new $t().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new $t().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;const e=t.clippingPlanes;let i=null;if(e!==null){const s=e.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=e[r].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}}const Ai=new W,yh=new W,wa=new W,Ma=new W;class Jx{constructor(t=new W,e=new W(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Ai)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);const i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){const e=Ai.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Ai.copy(this.origin).addScaledVector(this.direction,e),Ai.distanceToSquared(t))}distanceSqToSegment(t,e,i,s){yh.copy(t).add(e).multiplyScalar(.5),wa.copy(e).sub(t).normalize(),Ma.copy(this.origin).sub(yh);const r=t.distanceTo(e)*.5,o=-this.direction.dot(wa),a=Ma.dot(this.direction),l=-Ma.dot(wa),c=Ma.lengthSq(),h=Math.abs(1-o*o);let u,d,f,p;if(h>0)if(u=o*l-a,d=o*a-l,p=r*h,u>=0)if(d>=-p)if(d<=p){const v=1/h;u*=v,d*=v,f=u*(u+o*d+2*a)+d*(o*u+d+2*l)+c}else d=r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d<=-p?(u=Math.max(0,-(-o*r+a)),d=u>0?-r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c):d<=p?(u=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(u=Math.max(0,-(o*r+a)),d=u>0?r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c);else d=o>0?-r:r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(yh).addScaledVector(wa,d),f}intersectSphere(t,e){if(t.radius<0)return null;Ai.subVectors(t.center,this.origin);const i=Ai.dot(this.direction),s=Ai.dot(Ai)-i*i,r=t.radius*t.radius;if(s>r)return null;const o=Math.sqrt(r-s),a=i-o,l=i+o;return l<0?null:a<0?this.at(l,e):this.at(a,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){const e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;const i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){const i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){const e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,s,r,o,a,l;const c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(i=(t.min.x-d.x)*c,s=(t.max.x-d.x)*c):(i=(t.max.x-d.x)*c,s=(t.min.x-d.x)*c),h>=0?(r=(t.min.y-d.y)*h,o=(t.max.y-d.y)*h):(r=(t.max.y-d.y)*h,o=(t.min.y-d.y)*h),i>o||r>s||((r>i||isNaN(i))&&(i=r),(o<s||isNaN(s))&&(s=o),u>=0?(a=(t.min.z-d.z)*u,l=(t.max.z-d.z)*u):(a=(t.max.z-d.z)*u,l=(t.min.z-d.z)*u),i>l||a>s)||((a>i||i!==i)&&(i=a),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,e)}intersectsBox(t){return this.intersectBox(t,Ai)!==null}intersectTriangle(t,e,i,s,r){const o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,u=t.x-o.x,d=t.y-o.y,f=t.z-o.z,p=e.x-o.x,v=e.y-o.y,m=e.z-o.z,g=i.x-o.x,_=i.y-o.y,E=i.z-o.z,w=Math.abs(l),T=Math.abs(c),M=Math.abs(h);let x,y,R,C,I,L,D,P,B,H,z,et;if(w>=T&&w>=M?(R=l,L=u,B=p,et=g,l>=0?(x=c,y=h,C=d,I=f,D=v,P=m,H=_,z=E):(x=h,y=c,C=f,I=d,D=m,P=v,H=E,z=_)):T>=M?(R=c,L=d,B=v,et=_,c>=0?(x=h,y=l,C=f,I=u,D=m,P=p,H=E,z=g):(x=l,y=h,C=u,I=f,D=p,P=m,H=g,z=E)):(R=h,L=f,B=m,et=E,h>=0?(x=l,y=c,C=u,I=d,D=p,P=v,H=g,z=_):(x=c,y=l,C=d,I=u,D=v,P=p,H=_,z=g)),R===0)return null;const X=x/R,q=y/R,Z=1/R,dt=C-X*L,Mt=I-q*L,K=D-X*B,lt=P-q*B,k=H-X*et,nt=z-q*et,V=k*lt-nt*K,rt=dt*nt-Mt*k,Ct=K*Mt-lt*dt;if(s){if(V<0||rt<0||Ct<0)return null}else if((V<0||rt<0||Ct<0)&&(V>0||rt>0||Ct>0))return null;const ot=V+rt+Ct;if(ot===0)return null;const Pt=Z*(V*L+rt*B+Ct*et);return(ot>0?Pt<0:Pt>0)?null:this.at(Pt/ot,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class UE extends Ko{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new re(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new hs,this.combine=Mx,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}}const cm=new qt,ys=new Jx,Ea=new ds,hm=new W,Aa=new W,Ta=new W,Ca=new W,_h=new W,Ra=new W,um=new W,Ia=new W;class Xe extends Sn{constructor(t=new en,e=new UE){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){const e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){const s=e[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(t,e){const i=this.geometry,s=i.attributes.position,r=i.morphAttributes.position,o=i.morphTargetsRelative;e.fromBufferAttribute(s,t);const a=this.morphTargetInfluences;if(r&&a){Ra.set(0,0,0);for(let l=0,c=r.length;l<c;l++){const h=a[l],u=r[l];h!==0&&(_h.fromBufferAttribute(u,t),o?Ra.addScaledVector(_h,h):Ra.addScaledVector(_h.sub(e),h))}e.add(Ra)}return e}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){const i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Ea.copy(i.boundingSphere),Ea.applyMatrix4(r),ys.copy(t.ray).recast(t.near),!(Ea.containsPoint(ys.origin)===!1&&(ys.intersectSphere(Ea,hm)===null||ys.origin.distanceToSquared(hm)>(t.far-t.near)**2))&&(cm.copy(r).invert(),ys.copy(t.ray).applyMatrix4(cm),!(i.boundingBox!==null&&ys.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,ys)))}_computeIntersections(t,e,i){let s;const r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(a!==null)if(Array.isArray(o))for(let p=0,v=d.length;p<v;p++){const m=d[p],g=o[m.materialIndex],_=Math.max(m.start,f.start),E=Math.min(a.count,Math.min(m.start+m.count,f.start+f.count));for(let w=_,T=E;w<T;w+=3){const M=a.getX(w),x=a.getX(w+1),y=a.getX(w+2);s=La(this,g,t,i,c,h,u,M,x,y),s&&(s.faceIndex=Math.floor(w/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{const p=Math.max(0,f.start),v=Math.min(a.count,f.start+f.count);for(let m=p,g=v;m<g;m+=3){const _=a.getX(m),E=a.getX(m+1),w=a.getX(m+2);s=La(this,o,t,i,c,h,u,_,E,w),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(o))for(let p=0,v=d.length;p<v;p++){const m=d[p],g=o[m.materialIndex],_=Math.max(m.start,f.start),E=Math.min(l.count,Math.min(m.start+m.count,f.start+f.count));for(let w=_,T=E;w<T;w+=3){const M=w,x=w+1,y=w+2;s=La(this,g,t,i,c,h,u,M,x,y),s&&(s.faceIndex=Math.floor(w/3),s.face.materialIndex=m.materialIndex,e.push(s))}}else{const p=Math.max(0,f.start),v=Math.min(l.count,f.start+f.count);for(let m=p,g=v;m<g;m+=3){const _=m,E=m+1,w=m+2;s=La(this,o,t,i,c,h,u,_,E,w),s&&(s.faceIndex=Math.floor(m/3),e.push(s))}}}}function BE(n,t,e,i,s,r,o,a){let l;if(t.side===Ve?l=i.intersectTriangle(o,r,s,!0,a):l=i.intersectTriangle(s,r,o,t.side===Bs,a),l===null)return null;Ia.copy(a),Ia.applyMatrix4(n.matrixWorld);const c=e.ray.origin.distanceTo(Ia);return c<e.near||c>e.far?null:{distance:c,point:Ia.clone(),object:n}}function La(n,t,e,i,s,r,o,a,l,c){n.getVertexPosition(a,Aa),n.getVertexPosition(l,Ta),n.getVertexPosition(c,Ca);const h=BE(n,t,e,i,Aa,Ta,Ca,um);if(h){const u=new W;Yn.getBarycoord(um,Aa,Ta,Ca,u),s&&(h.uv=Yn.getInterpolatedAttribute(s,a,l,c,u,new $t)),r&&(h.uv1=Yn.getInterpolatedAttribute(r,a,l,c,u,new $t)),o&&(h.normal=Yn.getInterpolatedAttribute(o,a,l,c,u,new W),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));const d={a,b:l,c,normal:new W,materialIndex:0};Yn.getNormal(Aa,Ta,Ca,d.normal),h.face=d,h.barycoord=u}return h}class tc extends vn{constructor(t=null,e=1,i=1,s,r,o,a,l,c=Ce,h=Ce,u,d){super(null,o,a,l,c,h,s,r,u,d),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class Wo extends Oi{constructor(t,e,i,s=1){super(t,e,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){const t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}}const ir=new qt,dm=new qt,Pa=[],fm=new Gs,zE=new qt,jr=new Xe,Qr=new ds;class $o extends Xe{constructor(t,e,i){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new Wo(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,zE)}computeBoundingBox(){const t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new Gs),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,ir),fm.copy(t.boundingBox).applyMatrix4(ir),this.boundingBox.union(fm)}computeBoundingSphere(){const t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new ds),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,ir),Qr.copy(t.boundingSphere).applyMatrix4(ir),this.boundingSphere.union(Qr)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){const i=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,o=t*r+1;for(let a=0;a<i.length;a++)i[a]=s[o+a]}raycast(t,e){const i=this.matrixWorld,s=this.count;if(jr.geometry=this.geometry,jr.material=this.material,jr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Qr.copy(this.boundingSphere),Qr.applyMatrix4(i),t.ray.intersectsSphere(Qr)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,ir),dm.multiplyMatrices(i,ir),jr.matrixWorld=dm,jr.raycast(t,Pa);for(let o=0,a=Pa.length;o<a;o++){const l=Pa[o];l.instanceId=r,l.object=this,e.push(l)}Pa.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new Wo(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){const i=e.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new tc(new Float32Array(s*this.count),s,this.count,zd,On));const r=this.morphTexture.source.data.data;let o=0;for(let c=0;c<i.length;c++)o+=i[c];const a=this.geometry.morphTargetsRelative?1:1-o,l=s*t;return r[l]=a,r.set(i,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}}const _s=new ds,WE=new $t(.5,.5),Da=new W;class Nl{constructor(t=new ji,e=new ji,i=new ji,s=new ji,r=new ji,o=new ji){this.planes=[t,e,i,s,r,o]}set(t,e,i,s,r,o){const a=this.planes;return a[0].copy(t),a[1].copy(e),a[2].copy(i),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(t){const e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=Zn,i=!1){const s=this.planes,r=t.elements,o=r[0],a=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],f=r[7],p=r[8],v=r[9],m=r[10],g=r[11],_=r[12],E=r[13],w=r[14],T=r[15];if(s[0].setComponents(c-o,f-h,g-p,T-_).normalize(),s[1].setComponents(c+o,f+h,g+p,T+_).normalize(),s[2].setComponents(c+a,f+u,g+v,T+E).normalize(),s[3].setComponents(c-a,f-u,g-v,T-E).normalize(),i)s[4].setComponents(l,d,m,w).normalize(),s[5].setComponents(c-l,f-d,g-m,T-w).normalize();else if(s[4].setComponents(c-l,f-d,g-m,T-w).normalize(),e===Zn)s[5].setComponents(c+l,f+d,g+m,T+w).normalize();else if(e===Pl)s[5].setComponents(l,d,m,w).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),_s.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{const e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),_s.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(_s)}intersectsSprite(t){_s.center.set(0,0,0);const e=WE.distanceTo(t.center);return _s.radius=.7071067811865476+e,_s.applyMatrix4(t.matrixWorld),this.intersectsSphere(_s)}intersectsSphere(t){const e=this.planes,i=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(t){const e=this.planes;for(let i=0;i<6;i++){const s=e[i];if(Da.x=s.normal.x>0?t.max.x:t.min.x,Da.y=s.normal.y>0?t.max.y:t.min.y,Da.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(Da)<0)return!1}return!0}containsPoint(t){const e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}const pm=new qt;class qd{constructor(){this.coordinateSystem=Zn,this._frustums=[],this._count=0}setFromArrayCamera(t){const e=t.cameras,i=this._frustums;for(let s=0;s<e.length;s++){const r=e[s];pm.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[s]===void 0&&(i[s]=new Nl),i[s].setFromProjectionMatrix(pm,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){const e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){const e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){const e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){const e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){const e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;const e=this._frustums,i=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new Nl),e[s].copy(i[s]);return this._count=t._count,this}clone(){return new qd().copy(this)}}class $E extends Ko{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new re(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}}const mm=new qt,ju=new Jx,Na=new ds,ka=new W;class Yd extends Sn{constructor(t=new en,e=new $E){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){const i=this.geometry,s=this.matrixWorld,r=t.params.Points.threshold,o=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Na.copy(i.boundingSphere),Na.applyMatrix4(s),Na.radius+=r,t.ray.intersectsSphere(Na)===!1)return;mm.copy(s).invert(),ju.copy(t.ray).applyMatrix4(mm);const a=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=i.index,u=i.attributes.position;if(c!==null){const d=Math.max(0,o.start),f=Math.min(c.count,o.start+o.count);for(let p=d,v=f;p<v;p++){const m=c.getX(p);ka.fromBufferAttribute(u,m),gm(ka,m,l,s,t,e,this)}}else{const d=Math.max(0,o.start),f=Math.min(u.count,o.start+o.count);for(let p=d,v=f;p<v;p++)ka.fromBufferAttribute(u,p),gm(ka,p,l,s,t,e,this)}}updateMorphTargets(){const e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){const s=e[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}}function gm(n,t,e,i,s,r,o){const a=ju.distanceSqToPoint(n);if(a<e){const l=new W;ju.closestPointToPoint(n,l),l.applyMatrix4(i);const c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}class jx extends vn{constructor(t=[],e=Ir,i,s,r,o,a,l,c,h){super(t,e,i,s,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}}class Pr extends vn{constructor(t,e,i=gi,s,r,o,a=Ce,l=Ce,c,h=cs,u=1){if(h!==cs&&h!==rs)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");const d={width:t,height:e,depth:u};super(d,s,r,o,a,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Xd(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){const e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}}class Qx extends Pr{constructor(t,e=gi,i=Ir,s,r,o=Ce,a=Ce,l,c=cs){const h={width:t,height:t,depth:1},u=[h,h,h,h,h,h];super(t,t,e,i,s,r,o,a,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}}class tv extends vn{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}}class zi extends en{constructor(t=1,e=1,i=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:s,heightSegments:r,depthSegments:o};const a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);const l=[],c=[],h=[],u=[];let d=0,f=0;p("z","y","x",-1,-1,i,e,t,o,r,0),p("z","y","x",1,-1,i,e,-t,o,r,1),p("x","z","y",1,1,t,i,e,s,o,2),p("x","z","y",1,-1,t,i,-e,s,o,3),p("x","y","z",1,-1,t,e,i,s,r,4),p("x","y","z",-1,-1,t,e,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new ye(c,3)),this.setAttribute("normal",new ye(h,3)),this.setAttribute("uv",new ye(u,2));function p(v,m,g,_,E,w,T,M,x,y,R){const C=w/x,I=T/y,L=w/2,D=T/2,P=M/2,B=x+1,H=y+1;let z=0,et=0;const X=new W;for(let q=0;q<H;q++){const Z=q*I-D;for(let dt=0;dt<B;dt++){const Mt=dt*C-L;X[v]=Mt*_,X[m]=Z*E,X[g]=P,c.push(X.x,X.y,X.z),X[v]=0,X[m]=0,X[g]=M>0?1:-1,h.push(X.x,X.y,X.z),u.push(dt/x),u.push(1-q/y),z+=1}}for(let q=0;q<y;q++)for(let Z=0;Z<x;Z++){const dt=d+Z+B*q,Mt=d+Z+B*(q+1),K=d+(Z+1)+B*(q+1),lt=d+(Z+1)+B*q;l.push(dt,Mt,lt),l.push(Mt,K,lt),et+=6}a.addGroup(f,et,R),f+=et,d+=z}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new zi(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}}class Kd extends en{constructor(t=1,e=1,i=1,s=32,r=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:i,radialSegments:s,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:l};const c=this;s=Math.floor(s),r=Math.floor(r);const h=[],u=[],d=[],f=[];let p=0;const v=[],m=i/2;let g=0;_(),o===!1&&(t>0&&E(!0),e>0&&E(!1)),this.setIndex(h),this.setAttribute("position",new ye(u,3)),this.setAttribute("normal",new ye(d,3)),this.setAttribute("uv",new ye(f,2));function _(){const w=new W,T=new W;let M=0;const x=(e-t)/i;for(let y=0;y<=r;y++){const R=[],C=y/r,I=C*(e-t)+t;for(let L=0;L<=s;L++){const D=L/s,P=D*l+a,B=Math.sin(P),H=Math.cos(P);T.x=I*B,T.y=-C*i+m,T.z=I*H,u.push(T.x,T.y,T.z),w.set(B,x,H).normalize(),d.push(w.x,w.y,w.z),f.push(D,1-C),R.push(p++)}v.push(R)}for(let y=0;y<s;y++)for(let R=0;R<r;R++){const C=v[R][y],I=v[R+1][y],L=v[R+1][y+1],D=v[R][y+1];(t>0||R!==0)&&(h.push(C,I,D),M+=3),(e>0||R!==r-1)&&(h.push(I,L,D),M+=3)}c.addGroup(g,M,0),g+=M}function E(w){const T=p,M=new $t,x=new W;let y=0;const R=w===!0?t:e,C=w===!0?1:-1;for(let L=1;L<=s;L++)u.push(0,m*C,0),d.push(0,C,0),f.push(.5,.5),p++;const I=p;for(let L=0;L<=s;L++){const P=L/s*l+a,B=Math.cos(P),H=Math.sin(P);x.x=R*H,x.y=m*C,x.z=R*B,u.push(x.x,x.y,x.z),d.push(0,C,0),M.x=B*.5+.5,M.y=H*.5*C+.5,f.push(M.x,M.y),p++}for(let L=0;L<s;L++){const D=T+L,P=I+L;w===!0?h.push(P,P+1,D):h.push(P+1,P,D),y+=3}c.addGroup(g,y,w===!0?1:2),g+=y}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new Kd(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}}class ec extends en{constructor(t=[],e=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:i,detail:s};const r=[],o=[];a(s),c(i),h(),this.setAttribute("position",new ye(r,3)),this.setAttribute("normal",new ye(r.slice(),3)),this.setAttribute("uv",new ye(o,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function a(_){const E=new W,w=new W,T=new W;for(let M=0;M<e.length;M+=3)f(e[M+0],E),f(e[M+1],w),f(e[M+2],T),l(E,w,T,_)}function l(_,E,w,T){const M=T+1,x=[];for(let y=0;y<=M;y++){x[y]=[];const R=_.clone().lerp(w,y/M),C=E.clone().lerp(w,y/M),I=M-y;for(let L=0;L<=I;L++)L===0&&y===M?x[y][L]=R:x[y][L]=R.clone().lerp(C,L/I)}for(let y=0;y<M;y++)for(let R=0;R<2*(M-y)-1;R++){const C=Math.floor(R/2);R%2===0?(d(x[y][C+1]),d(x[y+1][C]),d(x[y][C])):(d(x[y][C+1]),d(x[y+1][C+1]),d(x[y+1][C]))}}function c(_){const E=new W;for(let w=0;w<r.length;w+=3)E.x=r[w+0],E.y=r[w+1],E.z=r[w+2],E.normalize().multiplyScalar(_),r[w+0]=E.x,r[w+1]=E.y,r[w+2]=E.z}function h(){const _=new W;for(let E=0;E<r.length;E+=3){_.x=r[E+0],_.y=r[E+1],_.z=r[E+2];const w=m(_)/2/Math.PI+.5,T=g(_)/Math.PI+.5;o.push(w,1-T)}p(),u()}function u(){for(let _=0;_<o.length;_+=6){const E=o[_+0],w=o[_+2],T=o[_+4],M=Math.max(E,w,T),x=Math.min(E,w,T);M>.9&&x<.1&&(E<.2&&(o[_+0]+=1),w<.2&&(o[_+2]+=1),T<.2&&(o[_+4]+=1))}}function d(_){r.push(_.x,_.y,_.z)}function f(_,E){const w=_*3;E.x=t[w+0],E.y=t[w+1],E.z=t[w+2]}function p(){const _=new W,E=new W,w=new W,T=new W,M=new $t,x=new $t,y=new $t;for(let R=0,C=0;R<r.length;R+=9,C+=6){_.set(r[R+0],r[R+1],r[R+2]),E.set(r[R+3],r[R+4],r[R+5]),w.set(r[R+6],r[R+7],r[R+8]),M.set(o[C+0],o[C+1]),x.set(o[C+2],o[C+3]),y.set(o[C+4],o[C+5]),T.copy(_).add(E).add(w).divideScalar(3);const I=m(T);v(M,C+0,_,I),v(x,C+2,E,I),v(y,C+4,w,I)}}function v(_,E,w,T){T<0&&_.x===1&&(o[E]=_.x-1),w.x===0&&w.z===0&&(o[E]=T/2/Math.PI+.5)}function m(_){return Math.atan2(_.z,-_.x)}function g(_){return Math.atan2(-_.y,Math.sqrt(_.x*_.x+_.z*_.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new ec(t.vertices,t.indices,t.radius,t.detail)}}class nc extends ec{constructor(t=1,e=0){const i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new nc(t.radius,t.detail)}}class Zd extends ec{constructor(t=1,e=0){const i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,s,t,e),this.type="OctahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new Zd(t.radius,t.detail)}}class Zo extends en{constructor(t=1,e=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:s};const r=t/2,o=e/2,a=Math.floor(i),l=Math.floor(s),c=a+1,h=l+1,u=t/a,d=e/l,f=[],p=[],v=[],m=[];for(let g=0;g<h;g++){const _=g*d-o;for(let E=0;E<c;E++){const w=E*u-r;p.push(w,-_,0),v.push(0,0,1),m.push(E/a),m.push(1-g/l)}}for(let g=0;g<l;g++)for(let _=0;_<a;_++){const E=_+c*g,w=_+c*(g+1),T=_+1+c*(g+1),M=_+1+c*g;f.push(E,w,M),f.push(w,T,M)}this.setIndex(f),this.setAttribute("position",new ye(p,3)),this.setAttribute("normal",new ye(v,3)),this.setAttribute("uv",new ye(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new Zo(t.width,t.height,t.widthSegments,t.heightSegments)}}class Jo extends en{constructor(t=1,e=32,i=16,s=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:s,phiLength:r,thetaStart:o,thetaLength:a},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));const l=Math.min(o+a,Math.PI);let c=0;const h=[],u=new W,d=new W,f=[],p=[],v=[],m=[];for(let g=0;g<=i;g++){const _=[],E=g/i,w=o+E*a,T=t*Math.cos(w),M=Math.sqrt(t*t-T*T);let x=0;g===0&&o===0?x=.5/e:g===i&&l===Math.PI&&(x=-.5/e);for(let y=0;y<=e;y++){const R=y/e,C=s+R*r;u.x=-M*Math.cos(C),u.y=T,u.z=M*Math.sin(C),p.push(u.x,u.y,u.z),d.copy(u).normalize(),v.push(d.x,d.y,d.z),m.push(R+x,1-E),_.push(c++)}h.push(_)}for(let g=0;g<i;g++)for(let _=0;_<e;_++){const E=h[g][_+1],w=h[g][_],T=h[g+1][_],M=h[g+1][_+1];(g!==0||o>0)&&f.push(E,w,M),(g!==i-1||l<Math.PI)&&f.push(w,T,M)}this.setIndex(f),this.setAttribute("position",new ye(p,3)),this.setAttribute("normal",new ye(v,3)),this.setAttribute("uv",new ye(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new Jo(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}}function Dr(n){const t={};for(const e in n){t[e]={};for(const i in n[e]){const s=n[e][i];if(xm(s))s.isRenderTargetTexture?(Ft("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=s.clone();else if(Array.isArray(s))if(xm(s[0])){const r=[];for(let o=0,a=s.length;o<a;o++)r[o]=s[o].clone();t[e][i]=r}else t[e][i]=s.slice();else t[e][i]=s}}return t}function xn(n){const t={};for(let e=0;e<n.length;e++){const i=Dr(n[e]);for(const s in i)t[s]=i[s]}return t}function xm(n){return n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)}function GE(n){const t=[];for(let e=0;e<n.length;e++)t.push(n[e].clone());return t}function ev(n){const t=n.getRenderTarget();return t===null?n.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:Qt.workingColorSpace}const HE={clone:Dr,merge:xn};var VE=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,XE=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class nn extends Ko{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=VE,this.fragmentShader=XE,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Dr(t.uniforms),this.uniformsGroups=GE(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){const e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(const s in this.uniforms){const o=this.uniforms[s].value;o&&o.isTexture?e.uniforms[s]={type:"t",value:o.toJSON(t).uuid}:o&&o.isColor?e.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?e.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?e.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?e.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?e.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?e.uniforms[s]={type:"m4",value:o.toArray()}:e.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;const i={};for(const s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(const i in t.uniforms){const s=t.uniforms[i];switch(this.uniforms[i]={},s.type){case"t":this.uniforms[i].value=e[s.value]||null;break;case"c":this.uniforms[i].value=new re().setHex(s.value);break;case"v2":this.uniforms[i].value=new $t().fromArray(s.value);break;case"v3":this.uniforms[i].value=new W().fromArray(s.value);break;case"v4":this.uniforms[i].value=new be().fromArray(s.value);break;case"m3":this.uniforms[i].value=new zt().fromArray(s.value);break;case"m4":this.uniforms[i].value=new qt().fromArray(s.value);break;default:this.uniforms[i].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(const i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}}class qE extends nn{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class YE extends Ko{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=G1,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}}class KE extends Ko{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}}const Fa=new W,Oa=new yi,ri=new W;class nv extends Sn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new qt,this.projectionMatrix=new qt,this.projectionMatrixInverse=new qt,this.coordinateSystem=Zn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(Fa,Oa,ri),ri.x===1&&ri.y===1&&ri.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Fa,Oa,ri.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){super.updateWorldMatrix(t,e,i),this.matrixWorld.decompose(Fa,Oa,ri),ri.x===1&&ri.y===1&&ri.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Fa,Oa,ri.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}}const Yi=new W,vm=new $t,ym=new $t;class Vn extends nv{constructor(t=50,e=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){const e=.5*this.getFilmHeight()/t;this.fov=zo*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){const t=Math.tan(Ao*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return zo*2*Math.atan(Math.tan(Ao*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){Yi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Yi.x,Yi.y).multiplyScalar(-t/Yi.z),Yi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Yi.x,Yi.y).multiplyScalar(-t/Yi.z)}getViewSize(t,e){return this.getViewBounds(t,vm,ym),e.subVectors(ym,vm)}setViewOffset(t,e,i,s,r,o){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const t=this.near;let e=t*Math.tan(Ao*.5*this.fov)/this.zoom,i=2*e,s=this.aspect*i,r=-.5*s;const o=this.view;if(this.view!==null&&this.view.enabled){const l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*s/l,e-=o.offsetY*i/c,s*=o.width/l,i*=o.height/c}const a=this.filmOffset;a!==0&&(r+=t*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){const e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}}class iv extends nv{constructor(t=-1,e=1,i=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2;let r=i-t,o=i+t,a=s+e,l=s-e;if(this.view!==null&&this.view.enabled){const c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){const e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}}const sr=-90,rr=1;class Qu extends Sn{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;const s=new Vn(sr,rr,t,e);s.layers=this.layers,this.add(s);const r=new Vn(sr,rr,t,e);r.layers=this.layers,this.add(r);const o=new Vn(sr,rr,t,e);o.layers=this.layers,this.add(o);const a=new Vn(sr,rr,t,e);a.layers=this.layers,this.add(a);const l=new Vn(sr,rr,t,e);l.layers=this.layers,this.add(l);const c=new Vn(sr,rr,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){const t=this.coordinateSystem,e=this.children.concat(),[i,s,r,o,a,l]=e;for(const c of e)this.remove(c);if(t===Zn)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Pl)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(const c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();const{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());const[r,o,a,l,c,h]=this.children,u=t.getRenderTarget(),d=t.getActiveCubeFace(),f=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;const v=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let m=!1;t.isWebGLRenderer===!0?m=t.state.buffers.depth.getReversed():m=t.reversedDepthBuffer,t.setRenderTarget(i,0,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(i,1,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,2,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,3,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.mipmapsAutoUpdate=v,t.setRenderTarget(i,5,s),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(u,d,f),t.xr.enabled=p,i.texture.needsPMREMUpdate=!0}}class ZE extends Vn{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}}function _m(n,t,e,i){const s=JE(i);switch(e){case Ox:return n*t;case zd:return n*t/s.components*s.byteLength;case Wd:return n*t/s.components*s.byteLength;case zs:return n*t*2/s.components*s.byteLength;case $d:return n*t*2/s.components*s.byteLength;case Ux:return n*t*3/s.components*s.byteLength;case Un:return n*t*4/s.components*s.byteLength;case Gd:return n*t*4/s.components*s.byteLength;case al:case ll:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*8;case cl:case hl:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case Su:case Mu:return Math.max(n,16)*Math.max(t,8)/4;case bu:case wu:return Math.max(n,8)*Math.max(t,8)/2;case Eu:case Au:case Cu:case Ru:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*8;case Tu:case Rl:case Iu:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case Lu:return Math.floor((n+3)/4)*Math.floor((t+3)/4)*16;case Pu:return Math.floor((n+4)/5)*Math.floor((t+3)/4)*16;case Du:return Math.floor((n+4)/5)*Math.floor((t+4)/5)*16;case Nu:return Math.floor((n+5)/6)*Math.floor((t+4)/5)*16;case ku:return Math.floor((n+5)/6)*Math.floor((t+5)/6)*16;case Fu:return Math.floor((n+7)/8)*Math.floor((t+4)/5)*16;case Ou:return Math.floor((n+7)/8)*Math.floor((t+5)/6)*16;case Uu:return Math.floor((n+7)/8)*Math.floor((t+7)/8)*16;case Bu:return Math.floor((n+9)/10)*Math.floor((t+4)/5)*16;case zu:return Math.floor((n+9)/10)*Math.floor((t+5)/6)*16;case Wu:return Math.floor((n+9)/10)*Math.floor((t+7)/8)*16;case $u:return Math.floor((n+9)/10)*Math.floor((t+9)/10)*16;case Gu:return Math.floor((n+11)/12)*Math.floor((t+9)/10)*16;case Hu:return Math.floor((n+11)/12)*Math.floor((t+11)/12)*16;case Vu:case Xu:case qu:return Math.ceil(n/4)*Math.ceil(t/4)*16;case Yu:case Ku:return Math.ceil(n/4)*Math.ceil(t/4)*8;case Il:case Zu:return Math.ceil(n/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function JE(n){switch(n){case Cn:case Dx:return{byteLength:1,components:1};case Uo:case Nx:case xi:return{byteLength:2,components:1};case Ud:case Bd:return{byteLength:2,components:4};case gi:case Od:case On:return{byteLength:4,components:1};case kx:case Fx:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Fd}}));typeof window<"u"&&(window.__THREE__?Ft("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Fd);function sv(){let n=null,t=!1,e=null,i=null;function s(r,o){i=n.requestAnimationFrame(s),e(r,o)}return{start:function(){t!==!0&&e!==null&&n!==null&&(i=n.requestAnimationFrame(s),t=!0)},stop:function(){n!==null&&n.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){n=r}}}function jE(n){const t=new WeakMap;function e(a,l){const c=a.array,h=a.usage,u=c.byteLength,d=n.createBuffer();n.bindBuffer(l,d),n.bufferData(l,c,h),a.onUploadCallback();let f;if(c instanceof Float32Array)f=n.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=n.HALF_FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?f=n.HALF_FLOAT:f=n.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=n.SHORT;else if(c instanceof Uint32Array)f=n.UNSIGNED_INT;else if(c instanceof Int32Array)f=n.INT;else if(c instanceof Int8Array)f=n.BYTE;else if(c instanceof Uint8Array)f=n.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:d,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:u}}function i(a,l,c){const h=l.array,u=l.updateRanges;if(n.bindBuffer(c,a),u.length===0)n.bufferSubData(c,0,h);else{u.sort((f,p)=>f.start-p.start);let d=0;for(let f=1;f<u.length;f++){const p=u[d],v=u[f];v.start<=p.start+p.count+1?p.count=Math.max(p.count,v.start+v.count-p.start):(++d,u[d]=v)}u.length=d+1;for(let f=0,p=u.length;f<p;f++){const v=u[f];n.bufferSubData(c,v.start*h.BYTES_PER_ELEMENT,h,v.start,v.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(a){return a.isInterleavedBufferAttribute&&(a=a.data),t.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);const l=t.get(a);l&&(n.deleteBuffer(l.buffer),t.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){const h=t.get(a);(!h||h.version<a.version)&&t.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}const c=t.get(a);if(c===void 0)t.set(a,e(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,a,l),c.version=a.version}}return{get:s,remove:r,update:o}}var QE=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,tA=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,eA=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,nA=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,iA=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,sA=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,rA=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,oA=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,aA=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,lA=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,cA=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,hA=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,uA=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,dA=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,fA=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,pA=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,mA=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,gA=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,xA=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,vA=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,yA=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,_A=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,bA=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,SA=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,wA=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,MA=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,EA=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,AA=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,TA=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,CA="gl_FragColor = linearToOutputTexel( gl_FragColor );",RA=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,IA=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,LA=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,PA=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,DA=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,NA=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,kA=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,FA=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,OA=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,UA=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,BA=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,zA=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,WA=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,$A=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,GA=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,HA=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,VA=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,XA=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,qA=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,YA=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,KA=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,ZA=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,JA=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,jA=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,QA=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,tT=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,eT=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,nT=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,iT=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,sT=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,rT=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,oT=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,aT=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,lT=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,cT=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,hT=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,uT=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,dT=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,fT=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,pT=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,mT=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,gT=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,xT=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,vT=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,yT=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,_T=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,bT=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,ST=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,wT=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,MT=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,ET=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,AT=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,TT=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,CT=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,RT=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,IT=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,LT=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,PT=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,DT=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,NT=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,kT=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,FT=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,OT=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,UT=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,BT=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,zT=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,WT=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,$T=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,GT=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,HT=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,VT=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,XT=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,qT=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,YT=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,KT=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,ZT=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,JT=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const jT=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,QT=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,tC=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,eC=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,nC=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,iC=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,sC=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,rC=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,oC=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,aC=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,lC=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,cC=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,hC=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,uC=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,dC=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,fC=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,pC=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,mC=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,gC=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,xC=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,vC=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,yC=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,_C=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,bC=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,SC=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,wC=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,MC=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,EC=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,AC=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,TC=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,CC=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,RC=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,IC=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,LC=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Xt={alphahash_fragment:QE,alphahash_pars_fragment:tA,alphamap_fragment:eA,alphamap_pars_fragment:nA,alphatest_fragment:iA,alphatest_pars_fragment:sA,aomap_fragment:rA,aomap_pars_fragment:oA,batching_pars_vertex:aA,batching_vertex:lA,begin_vertex:cA,beginnormal_vertex:hA,bsdfs:uA,iridescence_fragment:dA,bumpmap_pars_fragment:fA,clipping_planes_fragment:pA,clipping_planes_pars_fragment:mA,clipping_planes_pars_vertex:gA,clipping_planes_vertex:xA,color_fragment:vA,color_pars_fragment:yA,color_pars_vertex:_A,color_vertex:bA,common:SA,defaultnormal_vertex:wA,displacementmap_pars_vertex:MA,displacementmap_vertex:EA,emissivemap_fragment:AA,emissivemap_pars_fragment:TA,colorspace_fragment:CA,colorspace_pars_fragment:RA,envmap_fragment:IA,envmap_common_pars_fragment:LA,envmap_pars_fragment:PA,envmap_pars_vertex:DA,envmap_physical_pars_fragment:HA,envmap_vertex:NA,fog_vertex:kA,fog_pars_vertex:FA,fog_fragment:OA,fog_pars_fragment:UA,gradientmap_pars_fragment:BA,lightmap_pars_fragment:zA,lights_lambert_fragment:WA,lights_lambert_pars_fragment:$A,lights_pars_begin:GA,lights_toon_fragment:VA,lights_toon_pars_fragment:XA,lights_phong_fragment:qA,lights_phong_pars_fragment:YA,lights_physical_fragment:KA,lights_physical_pars_fragment:ZA,lights_fragment_begin:JA,lights_fragment_maps:jA,lights_fragment_end:QA,lightprobes_pars_fragment:tT,logdepthbuf_fragment:eT,logdepthbuf_pars_fragment:nT,logdepthbuf_pars_vertex:iT,logdepthbuf_vertex:sT,map_fragment:rT,map_pars_fragment:oT,map_particle_fragment:aT,map_particle_pars_fragment:lT,metalnessmap_fragment:cT,metalnessmap_pars_fragment:hT,morphinstance_vertex:uT,morphcolor_vertex:dT,morphnormal_vertex:fT,morphtarget_pars_vertex:pT,morphtarget_vertex:mT,normal_fragment_begin:gT,normal_fragment_maps:xT,normal_pars_fragment:vT,normal_pars_vertex:yT,normal_vertex:_T,normalmap_pars_fragment:bT,clearcoat_normal_fragment_begin:ST,clearcoat_normal_fragment_maps:wT,clearcoat_pars_fragment:MT,iridescence_pars_fragment:ET,opaque_fragment:AT,packing:TT,premultiplied_alpha_fragment:CT,project_vertex:RT,dithering_fragment:IT,dithering_pars_fragment:LT,roughnessmap_fragment:PT,roughnessmap_pars_fragment:DT,shadowmap_pars_fragment:NT,shadowmap_pars_vertex:kT,shadowmap_vertex:FT,shadowmask_pars_fragment:OT,skinbase_vertex:UT,skinning_pars_vertex:BT,skinning_vertex:zT,skinnormal_vertex:WT,specularmap_fragment:$T,specularmap_pars_fragment:GT,tonemapping_fragment:HT,tonemapping_pars_fragment:VT,transmission_fragment:XT,transmission_pars_fragment:qT,uv_pars_fragment:YT,uv_pars_vertex:KT,uv_vertex:ZT,worldpos_vertex:JT,background_vert:jT,background_frag:QT,backgroundCube_vert:tC,backgroundCube_frag:eC,cube_vert:nC,cube_frag:iC,depth_vert:sC,depth_frag:rC,distance_vert:oC,distance_frag:aC,equirect_vert:lC,equirect_frag:cC,linedashed_vert:hC,linedashed_frag:uC,meshbasic_vert:dC,meshbasic_frag:fC,meshlambert_vert:pC,meshlambert_frag:mC,meshmatcap_vert:gC,meshmatcap_frag:xC,meshnormal_vert:vC,meshnormal_frag:yC,meshphong_vert:_C,meshphong_frag:bC,meshphysical_vert:SC,meshphysical_frag:wC,meshtoon_vert:MC,meshtoon_frag:EC,points_vert:AC,points_frag:TC,shadow_vert:CC,shadow_frag:RC,sprite_vert:IC,sprite_frag:LC},St={common:{diffuse:{value:new re(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new zt},alphaMap:{value:null},alphaMapTransform:{value:new zt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new zt}},envmap:{envMap:{value:null},envMapRotation:{value:new zt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new zt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new zt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new zt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new zt},normalScale:{value:new $t(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new zt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new zt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new zt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new zt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new re(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new re(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new zt},alphaTest:{value:0},uvTransform:{value:new zt}},sprite:{diffuse:{value:new re(16777215)},opacity:{value:1},center:{value:new $t(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new zt},alphaMap:{value:null},alphaMapTransform:{value:new zt},alphaTest:{value:0}}},hi={basic:{uniforms:xn([St.common,St.specularmap,St.envmap,St.aomap,St.lightmap,St.fog]),vertexShader:Xt.meshbasic_vert,fragmentShader:Xt.meshbasic_frag},lambert:{uniforms:xn([St.common,St.specularmap,St.envmap,St.aomap,St.lightmap,St.emissivemap,St.bumpmap,St.normalmap,St.displacementmap,St.fog,St.lights,{emissive:{value:new re(0)},envMapIntensity:{value:1}}]),vertexShader:Xt.meshlambert_vert,fragmentShader:Xt.meshlambert_frag},phong:{uniforms:xn([St.common,St.specularmap,St.envmap,St.aomap,St.lightmap,St.emissivemap,St.bumpmap,St.normalmap,St.displacementmap,St.fog,St.lights,{emissive:{value:new re(0)},specular:{value:new re(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Xt.meshphong_vert,fragmentShader:Xt.meshphong_frag},standard:{uniforms:xn([St.common,St.envmap,St.aomap,St.lightmap,St.emissivemap,St.bumpmap,St.normalmap,St.displacementmap,St.roughnessmap,St.metalnessmap,St.fog,St.lights,{emissive:{value:new re(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Xt.meshphysical_vert,fragmentShader:Xt.meshphysical_frag},toon:{uniforms:xn([St.common,St.aomap,St.lightmap,St.emissivemap,St.bumpmap,St.normalmap,St.displacementmap,St.gradientmap,St.fog,St.lights,{emissive:{value:new re(0)}}]),vertexShader:Xt.meshtoon_vert,fragmentShader:Xt.meshtoon_frag},matcap:{uniforms:xn([St.common,St.bumpmap,St.normalmap,St.displacementmap,St.fog,{matcap:{value:null}}]),vertexShader:Xt.meshmatcap_vert,fragmentShader:Xt.meshmatcap_frag},points:{uniforms:xn([St.points,St.fog]),vertexShader:Xt.points_vert,fragmentShader:Xt.points_frag},dashed:{uniforms:xn([St.common,St.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Xt.linedashed_vert,fragmentShader:Xt.linedashed_frag},depth:{uniforms:xn([St.common,St.displacementmap]),vertexShader:Xt.depth_vert,fragmentShader:Xt.depth_frag},normal:{uniforms:xn([St.common,St.bumpmap,St.normalmap,St.displacementmap,{opacity:{value:1}}]),vertexShader:Xt.meshnormal_vert,fragmentShader:Xt.meshnormal_frag},sprite:{uniforms:xn([St.sprite,St.fog]),vertexShader:Xt.sprite_vert,fragmentShader:Xt.sprite_frag},background:{uniforms:{uvTransform:{value:new zt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Xt.background_vert,fragmentShader:Xt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new zt}},vertexShader:Xt.backgroundCube_vert,fragmentShader:Xt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Xt.cube_vert,fragmentShader:Xt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Xt.equirect_vert,fragmentShader:Xt.equirect_frag},distance:{uniforms:xn([St.common,St.displacementmap,{referencePosition:{value:new W},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Xt.distance_vert,fragmentShader:Xt.distance_frag},shadow:{uniforms:xn([St.lights,St.fog,{color:{value:new re(0)},opacity:{value:1}}]),vertexShader:Xt.shadow_vert,fragmentShader:Xt.shadow_frag}};hi.physical={uniforms:xn([hi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new zt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new zt},clearcoatNormalScale:{value:new $t(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new zt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new zt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new zt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new zt},sheen:{value:0},sheenColor:{value:new re(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new zt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new zt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new zt},transmissionSamplerSize:{value:new $t},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new zt},attenuationDistance:{value:0},attenuationColor:{value:new re(0)},specularColor:{value:new re(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new zt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new zt},anisotropyVector:{value:new $t},anisotropyMap:{value:null},anisotropyMapTransform:{value:new zt}}]),vertexShader:Xt.meshphysical_vert,fragmentShader:Xt.meshphysical_frag};const Ua={r:0,b:0,g:0},PC=new qt,rv=new zt;rv.set(-1,0,0,0,1,0,0,0,1);function DC(n,t,e,i,s,r){const o=new re(0);let a=s===!0?0:1,l,c,h=null,u=0,d=null;function f(_){let E=_.isScene===!0?_.background:null;if(E&&E.isTexture){const w=_.backgroundBlurriness>0;E=t.get(E,w)}return E}function p(_){let E=!1;const w=f(_);w===null?m(o,a):w&&w.isColor&&(m(w,1),E=!0);const T=n.xr.getEnvironmentBlendMode();T==="additive"?e.buffers.color.setClear(0,0,0,1,r):T==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(n.autoClear||E)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function v(_,E){const w=f(E);w&&w.isCubeTexture?(c===void 0&&(c=new Xe(new zi(1,1,1),new nn({name:"BackgroundCubeMaterial",uniforms:Dr(hi.backgroundCube.uniforms),vertexShader:hi.backgroundCube.vertexShader,fragmentShader:hi.backgroundCube.fragmentShader,side:Ve,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(T,M,x){this.matrixWorld.copyPosition(x.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=w,c.material.uniforms.backgroundBlurriness.value=E.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=E.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(PC.makeRotationFromEuler(E.backgroundRotation)).transpose(),w.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(rv),c.material.toneMapped=Qt.getTransfer(w.colorSpace)!==de,(h!==w||u!==w.version||d!==n.toneMapping)&&(c.material.needsUpdate=!0,h=w,u=w.version,d=n.toneMapping),c.layers.enableAll(),_.unshift(c,c.geometry,c.material,0,0,null)):w&&w.isTexture&&(l===void 0&&(l=new Xe(new Zo(2,2),new nn({name:"BackgroundMaterial",uniforms:Dr(hi.background.uniforms),vertexShader:hi.background.vertexShader,fragmentShader:hi.background.fragmentShader,side:Bs,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=w,l.material.uniforms.backgroundIntensity.value=E.backgroundIntensity,l.material.toneMapped=Qt.getTransfer(w.colorSpace)!==de,w.matrixAutoUpdate===!0&&w.updateMatrix(),l.material.uniforms.uvTransform.value.copy(w.matrix),(h!==w||u!==w.version||d!==n.toneMapping)&&(l.material.needsUpdate=!0,h=w,u=w.version,d=n.toneMapping),l.layers.enableAll(),_.unshift(l,l.geometry,l.material,0,0,null))}function m(_,E){_.getRGB(Ua,ev(n)),e.buffers.color.setClear(Ua.r,Ua.g,Ua.b,E,r)}function g(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return o},setClearColor:function(_,E=1){o.set(_),a=E,m(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(_){a=_,m(o,a)},render:p,addToRenderList:v,dispose:g}}function NC(n,t){const e=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=d(null);let r=s,o=!1;function a(I,L,D,P,B){let H=!1;const z=u(I,P,D,L);r!==z&&(r=z,c(r.object)),H=f(I,P,D,B),H&&p(I,P,D,B),B!==null&&t.update(B,n.ELEMENT_ARRAY_BUFFER),(H||o)&&(o=!1,w(I,L,D,P),B!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,t.get(B).buffer))}function l(){return n.createVertexArray()}function c(I){return n.bindVertexArray(I)}function h(I){return n.deleteVertexArray(I)}function u(I,L,D,P){const B=P.wireframe===!0;let H=i[L.id];H===void 0&&(H={},i[L.id]=H);const z=I.isInstancedMesh===!0?I.id:0;let et=H[z];et===void 0&&(et={},H[z]=et);let X=et[D.id];X===void 0&&(X={},et[D.id]=X);let q=X[B];return q===void 0&&(q=d(l()),X[B]=q),q}function d(I){const L=[],D=[],P=[];for(let B=0;B<e;B++)L[B]=0,D[B]=0,P[B]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:L,enabledAttributes:D,attributeDivisors:P,object:I,attributes:{},index:null}}function f(I,L,D,P){const B=r.attributes,H=L.attributes;let z=0;const et=D.getAttributes();for(const X in et)if(et[X].location>=0){const Z=B[X];let dt=H[X];if(dt===void 0&&(X==="instanceMatrix"&&I.instanceMatrix&&(dt=I.instanceMatrix),X==="instanceColor"&&I.instanceColor&&(dt=I.instanceColor)),Z===void 0||Z.attribute!==dt||dt&&Z.data!==dt.data)return!0;z++}return r.attributesNum!==z||r.index!==P}function p(I,L,D,P){const B={},H=L.attributes;let z=0;const et=D.getAttributes();for(const X in et)if(et[X].location>=0){let Z=H[X];Z===void 0&&(X==="instanceMatrix"&&I.instanceMatrix&&(Z=I.instanceMatrix),X==="instanceColor"&&I.instanceColor&&(Z=I.instanceColor));const dt={};dt.attribute=Z,Z&&Z.data&&(dt.data=Z.data),B[X]=dt,z++}r.attributes=B,r.attributesNum=z,r.index=P}function v(){const I=r.newAttributes;for(let L=0,D=I.length;L<D;L++)I[L]=0}function m(I){g(I,0)}function g(I,L){const D=r.newAttributes,P=r.enabledAttributes,B=r.attributeDivisors;D[I]=1,P[I]===0&&(n.enableVertexAttribArray(I),P[I]=1),B[I]!==L&&(n.vertexAttribDivisor(I,L),B[I]=L)}function _(){const I=r.newAttributes,L=r.enabledAttributes;for(let D=0,P=L.length;D<P;D++)L[D]!==I[D]&&(n.disableVertexAttribArray(D),L[D]=0)}function E(I,L,D,P,B,H,z){z===!0?n.vertexAttribIPointer(I,L,D,B,H):n.vertexAttribPointer(I,L,D,P,B,H)}function w(I,L,D,P){v();const B=P.attributes,H=D.getAttributes(),z=L.defaultAttributeValues;for(const et in H){const X=H[et];if(X.location>=0){let q=B[et];if(q===void 0&&(et==="instanceMatrix"&&I.instanceMatrix&&(q=I.instanceMatrix),et==="instanceColor"&&I.instanceColor&&(q=I.instanceColor)),q!==void 0){const Z=q.normalized,dt=q.itemSize,Mt=t.get(q);if(Mt===void 0)continue;const K=Mt.buffer,lt=Mt.type,k=Mt.bytesPerElement,nt=lt===n.INT||lt===n.UNSIGNED_INT||q.gpuType===Od;if(q.isInterleavedBufferAttribute){const V=q.data,rt=V.isInterleavedBuffer===!0?V.stride:V.itemSize,Ct=q.offset;if(V.isInstancedInterleavedBuffer||V.isInstancedBufferAttribute){for(let ot=0;ot<X.locationSize;ot++)g(X.location+ot,V.meshPerAttribute);I.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=V.meshPerAttribute*V.count)}else for(let ot=0;ot<X.locationSize;ot++)m(X.location+ot);n.bindBuffer(n.ARRAY_BUFFER,K);for(let ot=0;ot<X.locationSize;ot++)E(X.location+ot,dt/X.locationSize,lt,Z,rt*k,(Ct+dt/X.locationSize*ot)*k,nt)}else{if(q.isInstancedBufferAttribute){for(let V=0;V<X.locationSize;V++)g(X.location+V,q.meshPerAttribute);I.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=q.meshPerAttribute*q.count)}else for(let V=0;V<X.locationSize;V++)m(X.location+V);n.bindBuffer(n.ARRAY_BUFFER,K);for(let V=0;V<X.locationSize;V++)E(X.location+V,dt/X.locationSize,lt,Z,dt*k,dt/X.locationSize*V*k,nt)}}else if(z!==void 0){const Z=z[et];if(Z!==void 0)switch(Z.length){case 2:n.vertexAttrib2fv(X.location,Z);break;case 3:n.vertexAttrib3fv(X.location,Z);break;case 4:n.vertexAttrib4fv(X.location,Z);break;default:n.vertexAttrib1fv(X.location,Z)}}}}_()}function T(){R();for(const I in i){const L=i[I];for(const D in L){const P=L[D];for(const B in P){const H=P[B];for(const z in H)h(H[z].object),delete H[z];delete P[B]}}delete i[I]}}function M(I){if(i[I.id]===void 0)return;const L=i[I.id];for(const D in L){const P=L[D];for(const B in P){const H=P[B];for(const z in H)h(H[z].object),delete H[z];delete P[B]}}delete i[I.id]}function x(I){for(const L in i){const D=i[L];for(const P in D){const B=D[P];if(B[I.id]===void 0)continue;const H=B[I.id];for(const z in H)h(H[z].object),delete H[z];delete B[I.id]}}}function y(I){for(const L in i){const D=i[L],P=I.isInstancedMesh===!0?I.id:0,B=D[P];if(B!==void 0){for(const H in B){const z=B[H];for(const et in z)h(z[et].object),delete z[et];delete B[H]}delete D[P],Object.keys(D).length===0&&delete i[L]}}}function R(){C(),o=!0,r!==s&&(r=s,c(r.object))}function C(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:R,resetDefaultState:C,dispose:T,releaseStatesOfGeometry:M,releaseStatesOfObject:y,releaseStatesOfProgram:x,initAttributes:v,enableAttribute:m,disableUnusedAttributes:_}}function kC(n,t,e){let i;function s(l){i=l}function r(l,c){n.drawArrays(i,l,c),e.update(c,i,1)}function o(l,c,h){h!==0&&(n.drawArraysInstanced(i,l,c,h),e.update(c,i,h))}function a(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];e.update(d,i,1)}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a}function FC(n,t,e,i){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){const x=t.get("EXT_texture_filter_anisotropic");s=n.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(x){return!(x!==Un&&i.convert(x)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(x){const y=x===xi&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(x!==Cn&&x!==On&&!y&&i.convert(x)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE))}function l(x){if(x==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";x="mediump"}return x==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp";const h=l(c);h!==c&&(Ft("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);const u=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),d=e.logarithmicDepthBuffer===!0&&u===!1;e.reversedDepthBuffer===!0&&u===!1&&Ft("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&u===!0&&Ft("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");const f=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),v=n.getParameter(n.MAX_TEXTURE_SIZE),m=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),g=n.getParameter(n.MAX_VERTEX_ATTRIBS),_=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),E=n.getParameter(n.MAX_VARYING_VECTORS),w=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),T=n.getParameter(n.MAX_SAMPLES),M=n.getParameter(n.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:f,maxVertexTextures:p,maxTextureSize:v,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:_,maxVaryings:E,maxFragmentUniforms:w,maxSamples:T,samples:M}}function OC(n){const t=this;let e=null,i=0,s=!1,r=!1;const o=new ji,a=new zt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){const f=u.length!==0||d||i!==0||s;return s=d,i=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){e=h(u,d,0)},this.setState=function(u,d,f){const p=u.clippingPlanes,v=u.clipIntersection,m=u.clipShadows,g=n.get(u);if(!s||p===null||p.length===0||r&&!m)r?h(null):c();else{const _=r?0:i,E=_*4;let w=g.clippingState||null;l.value=w,w=h(p,d,E,f);for(let T=0;T!==E;++T)w[T]=e[T];g.clippingState=w,this.numIntersection=v?this.numPlanes:0,this.numPlanes+=_}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0}function h(u,d,f,p){const v=u!==null?u.length:0;let m=null;if(v!==0){if(m=l.value,p!==!0||m===null){const g=f+v*4,_=d.matrixWorldInverse;a.getNormalMatrix(_),(m===null||m.length<g)&&(m=new Float32Array(g));for(let E=0,w=f;E!==v;++E,w+=4)o.copy(u[E]).applyMatrix4(_,a),o.normal.toArray(m,w),m[w+3]=o.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=v,t.numIntersection=0,m}}class Jd extends ni{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;const i={width:t,height:t,depth:1},s=[i,i,i,i,i,i];this.texture=new jx(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;const i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new zi(5,5,5),r=new nn({name:"CubemapFromEquirect",uniforms:Dr(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:Ve,blending:wr});r.uniforms.tEquirect.value=e;const o=new Xe(s,r),a=e.minFilter;return e.minFilter===ss&&(e.minFilter=yn),new Qu(1,10,this).update(t,o),e.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(t,e=!0,i=!0,s=!0){const r=t.getRenderTarget();for(let o=0;o<6;o++)t.setRenderTarget(this,o),t.clear(e,i,s);t.setRenderTarget(r)}}const bm=256,UC=3,BC=20,ov=256,av=16,zC=3,WC=new W,$C=new re;class kl{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new Qu(1,10,null),this._boxMesh=new Xe(new zi(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,i=.1,s=100,r={}){const{size:o=256,position:a=WC}=r,l=this._renderer;this._setSize(o);const c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);const u=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,p=l.autoClearStencil,v=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,v===null&&(t.background=l.getClearColor($C));const m=new Qu(i,s,h);return m.position.copy(a),m.update(l,t),l.autoClear=u,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=p,t.background=v,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Mm(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=wm(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(bm,Gx(t))}_fromTexture(t,e){t.mapping===Ir||t.mapping===Oo?this._setSize(t.image.length===0?bm:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);const i=e||this._allocateTarget();return this._textureToCubemap(t),this._applyPMREM(i),i}_allocateTarget(){const t=this._cubeSize,e=Sm(t,!1,!1),i=Math.log2(t)-UC;for(let s=0;s<=i;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){const e=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==e||t&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=Sm(e,!0,t)),this._sourceTarget}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(t,e,i){const s=this._boxMesh,r=this._cubeCamera;s.material=i,r.renderTarget=t,r.activeMipmapLevel=e;const o=t.width>>e;t.viewport.set(0,0,o,o),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}_textureToCubemap(t){let e;t.mapping===Ir||t.mapping===Oo?(this._cubemapMaterial===null&&(this._cubemapMaterial=Mm()),e=this._cubemapMaterial,e.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=wm()),e=this._equirectMaterial),e.uniforms.envMap.value=t,this._renderCube(this._getSourceTarget(),0,e)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=GC(),this._integrationMaterial=HC());const e=this._cubeSize,i=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;const r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/av);for(let o=0;o<=i;o++){const a=kl.lodToRoughness(o,i);if(o>i-zC)r.roughness.value=a,this._renderCube(t,o,this._integrationMaterial);else{const l=a>0?Math.log2(e)+.5*Math.log2(6/(ov*Math.pow(a,4)))+.5:0;s.roughness.value=a,s.lodBias.value=l,this._renderCube(t,o,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=VC());const i=this._blurMaterial,s=i.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._renderCube(t,0,i),s.envMap.value=t.texture,this._renderCube(r,0,i)}}function Sm(n,t,e){return new Jd(n,{minFilter:ss,generateMipmaps:t,type:xi,colorSpace:Bo,depthBuffer:e})}function jo(n,t,e){return new nn({name:n,uniforms:t,vertexShader:Xt.cube_vert,fragmentShader:e,side:Ve,blending:wr,depthTest:!1,depthWrite:!1})}function GC(){return jo("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${ov}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function HC(){return jo("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:av}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function VC(){return jo("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${BC}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function wm(){return jo("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Mm(){return jo("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function XC(n){let t=new WeakMap,e=new WeakMap,i=null;function s(d,f=!1){return d==null?null:f?o(d):r(d)}function r(d){if(d&&d.isTexture){const f=d.mapping;if(f===Jc||f===jc)if(t.has(d)){const p=t.get(d).texture;return a(p,d.mapping)}else{const p=d.image;if(p&&p.height>0){const v=new Jd(p.height);return v.fromEquirectangularTexture(n,d),t.set(d,v),d.addEventListener("dispose",c),a(v.texture,d.mapping)}else return null}}return d}function o(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){const f=d.mapping,p=f===Jc||f===jc,v=f===Ir||f===Oo;if(p||v){let m=e.get(d);const g=m!==void 0?m.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g)return i===null&&(i=new kl(n)),m=p?i.fromEquirectangular(d,m):i.fromCubemap(d,m),m.texture.pmremVersion=d.pmremVersion,e.set(d,m),m.texture;if(m!==void 0)return m.texture;{const _=d.image;return p&&_&&_.height>0||v&&_&&l(_)?(i===null&&(i=new kl(n)),m=p?i.fromEquirectangular(d):i.fromCubemap(d),m.texture.pmremVersion=d.pmremVersion,e.set(d,m),d.addEventListener("dispose",h),m.texture):null}}}return d}function a(d,f){return f===Jc?d.mapping=Ir:f===jc&&(d.mapping=Oo),d}function l(d){let f=0;const p=6;for(let v=0;v<p;v++)d[v]!==void 0&&f++;return f===p}function c(d){const f=d.target;f.removeEventListener("dispose",c);const p=t.get(f);p!==void 0&&(t.delete(f),p.dispose())}function h(d){const f=d.target;f.removeEventListener("dispose",h);const p=e.get(f);p!==void 0&&(e.delete(f),p.dispose())}function u(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:s,dispose:u}}function qC(n){const t={};function e(i){if(t[i]!==void 0)return t[i];const s=n.getExtension(i);return t[i]=s,s}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){const s=e(i);return s===null&&ul("WebGLRenderer: "+i+" extension not supported."),s}}}function YC(n,t,e,i){const s={},r=new WeakMap,o=new FinalizationRegistry(p=>delete s[p]);function a(p){l(p.target)}function l(p){p.index!==null&&t.remove(p.index);for(const m in p.attributes)t.remove(p.attributes[m]);p.removeEventListener("dispose",a),delete s[p.id],o.unregister(p);const v=r.get(p);v&&(t.remove(v),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,e.memory.geometries--}function c(p,v){return s[v.id]!==void 0||(v.addEventListener("dispose",a),s[v.id]=new WeakRef(v),o.register(v,v.id,v),e.memory.geometries++),v}function h(p){const v=p.attributes;for(const m in v)t.update(v[m],n.ARRAY_BUFFER)}function u(p){const v=p.index,m=p.attributes.position;let g=0;if(m===void 0)return;const _=v!==null?v.array.length:m.array.length/3-1,E=m.count>=65535?Zx:Kx,w=new E(Math.ceil(_/3)*6,1),T=w.array;if(v!==null){const x=v.array;g=v.version;for(let y=0,R=0;y<_;y+=3){const C=x[y+0],I=x[y+1],L=x[y+2];T[R++]=C,T[R++]=I,T[R++]=I,T[R++]=L,T[R++]=L,T[R++]=C}}else{g=m.version;for(let x=0,y=0;x<_;x+=3){const R=x+0,C=x+1,I=x+2;T[y++]=R,T[y++]=C,T[y++]=C,T[y++]=I,T[y++]=I,T[y++]=R}}w.version=g;const M=r.get(p);M&&t.remove(M),r.set(p,w)}function d(p){const v=r.get(p);if(v){const m=p.index;m!==null&&v.version<m.version&&u(p)}else u(p);return r.get(p)}function f(){for(const p in s){const v=s[p].deref();v!==void 0&&l(v)}}return{get:c,update:h,getWireframeAttribute:d,dispose:f}}function KC(n,t,e){let i;function s(u){i=u}let r,o;function a(u){r=u.type,o=u.bytesPerElement}function l(u,d){n.drawElements(i,d,r,u*o),e.update(d,i,1)}function c(u,d,f){f!==0&&(n.drawElementsInstanced(i,d,r,u*o,f),e.update(d,i,f))}function h(u,d,f){if(f===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,d,0,r,u,0,f);let v=0;for(let m=0;m<f;m++)v+=d[m];e.update(v,i,1)}this.setMode=s,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function ZC(n){const t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,o,a){switch(e.calls++,o){case n.TRIANGLES:e.triangles+=a*(r/3);break;case n.LINES:e.lines+=a*(r/2);break;case n.LINE_STRIP:e.lines+=a*(r-1);break;case n.LINE_LOOP:e.lines+=a*r;break;case n.POINTS:e.points+=a*r;break;default:ae("WebGLInfo: Unknown draw mode:",o);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:i}}function JC(n,t,e){const i=new WeakMap,s=new be;function r(o,a,l){const c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0;let d=i.get(a);if(d===void 0||d.count!==u){let C=function(){y.dispose(),i.delete(a),a.removeEventListener("dispose",C)};var f=C;d!==void 0&&d.texture.dispose();const p=a.morphAttributes.position!==void 0,v=a.morphAttributes.normal!==void 0,m=a.morphAttributes.color!==void 0,g=a.morphAttributes.position||[],_=a.morphAttributes.normal||[],E=a.morphAttributes.color||[];let w=0;p===!0&&(w=1),v===!0&&(w=2),m===!0&&(w=3);let T=a.attributes.position.count*w,M=1;T>t.maxTextureSize&&(M=Math.ceil(T/t.maxTextureSize),T=t.maxTextureSize);const x=new Float32Array(T*M*4*u),y=new Xx(x,T,M,u);y.type=On,y.needsUpdate=!0;const R=w*4;for(let I=0;I<u;I++){const L=g[I],D=_[I],P=E[I],B=T*M*4*I;for(let H=0;H<L.count;H++){const z=H*R;p===!0&&(s.fromBufferAttribute(L,H),x[B+z+0]=s.x,x[B+z+1]=s.y,x[B+z+2]=s.z,x[B+z+3]=0),v===!0&&(s.fromBufferAttribute(D,H),x[B+z+4]=s.x,x[B+z+5]=s.y,x[B+z+6]=s.z,x[B+z+7]=0),m===!0&&(s.fromBufferAttribute(P,H),x[B+z+8]=s.x,x[B+z+9]=s.y,x[B+z+10]=s.z,x[B+z+11]=P.itemSize===4?s.w:1)}}d={count:u,texture:y,size:new $t(T,M)},i.set(a,d),a.addEventListener("dispose",C)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",o.morphTexture,e);else{let p=0;for(let m=0;m<c.length;m++)p+=c[m];const v=a.morphTargetsRelative?1:1-p;l.getUniforms().setValue(n,"morphTargetBaseInfluence",v),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",d.texture,e),l.getUniforms().setValue(n,"morphTargetsTextureSize",d.size)}return{update:r}}function jC(n,t,e,i,s){let r=new WeakMap;function o(c){const h=s.render.frame,u=c.geometry,d=t.get(c,u);if(r.get(d)!==h&&(t.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,n.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){const f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function a(){r=new WeakMap}function l(c){const h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:o,dispose:a}}const QC={[Ex]:"LINEAR_TONE_MAPPING",[Ax]:"REINHARD_TONE_MAPPING",[Tx]:"CINEON_TONE_MAPPING",[Cx]:"ACES_FILMIC_TONE_MAPPING",[Ix]:"AGX_TONE_MAPPING",[Lx]:"NEUTRAL_TONE_MAPPING",[Rx]:"CUSTOM_TONE_MAPPING"};function t2(n,t,e,i,s,r){const o=new ni(t,e,{type:n,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1});let a=null,l=null,c=null;const h=new en;h.setAttribute("position",new ye([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new ye([0,2,0,0,2,0],2));const u=new qE({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new Xe(h,u),f=new iv(-1,1,1,-1,0,1);let p=null,v=null,m=!1,g,_=null,E=[],w=!1;this.setSize=function(T,M){o.setSize(T,M),a!==null&&a.setSize(T,M),l!==null&&l.setSize(T,M);for(let x=0;x<E.length;x++){const y=E[x];y.setSize&&y.setSize(T,M)}},this.setEffects=function(T){E=T,w=E.length>0&&E[0].isRenderPass===!0;const M=o.width,x=o.height;E.length>0&&a===null&&(a=new ni(M,x,{type:xi,depthBuffer:!1,stencilBuffer:!1}),l=new ni(M,x,{type:xi,depthBuffer:!1,stencilBuffer:!1}));const y=s===!0&&E.some(R=>R.needsDepthTexture===!0);y!==(o.depthTexture!==null)&&(y===!0&&c===null&&(c=new Pr(M,x),r===!0&&(c.format=rs,c.type=Lr)),o.dispose(),o.depthTexture=y?c:null,o.resolveDepthBuffer=y,o.storeMultisampledDepthBuffer=y);for(let R=0;R<E.length;R++){const C=E[R];C.setSize&&C.setSize(M,x),y&&C.needsDepthTexture===!0&&C.setDepthTexture&&C.setDepthTexture(c)}},this.begin=function(T,M){if(m||T.toneMapping===ki&&E.length===0)return!1;if(_=M,M!==null){const x=M.width,y=M.height;(o.width!==x||o.height!==y)&&this.setSize(x,y)}return w===!1&&T.setRenderTarget(o),g=T.toneMapping,T.toneMapping=ki,!0},this.hasRenderPass=function(){return w},this.end=function(T,M){T.toneMapping=g,m=!0;let x=o,y=a;for(let R=0;R<E.length;R++){const C=E[R];C.enabled!==!1&&(C.render(T,y,x,M),C.needsSwap!==!1&&(x=y,y=y===a?l:a))}if(p!==T.outputColorSpace||v!==T.toneMapping){p=T.outputColorSpace,v=T.toneMapping,u.defines={},Qt.getTransfer(p)===de&&(u.defines.SRGB_TRANSFER="");const R=QC[v];R&&(u.defines[R]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=x.texture,T.setRenderTarget(_),T.render(d,f),_=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),h.dispose(),u.dispose()}}const lv=new vn,cv=new Pr(1,1),hv=new Qx(1),uv=new Xx,dv=new ME,fv=new jx,Em=[],Am=[],Tm=new Float32Array(16),Cm=new Float32Array(9),Rm=new Float32Array(4);function $r(n,t,e){const i=n[0];if(i<=0||i>0)return n;const s=t*e;let r=Em[s];if(r===void 0&&(r=new Float32Array(s),Em[s]=r),t!==0){i.toArray(r,0);for(let o=1,a=0;o!==t;++o)a+=e,n[o].toArray(r,a)}return r}function qe(n,t){if(n.length!==t.length)return!1;for(let e=0,i=n.length;e<i;e++)if(n[e]!==t[e])return!1;return!0}function Ye(n,t){for(let e=0,i=t.length;e<i;e++)n[e]=t[e]}function ic(n,t){let e=Am[t];e===void 0&&(e=new Int32Array(t),Am[t]=e);for(let i=0;i!==t;++i)e[i]=n.allocateTextureUnit();return e}function e2(n,t){const e=this.cache;e[0]!==t&&(n.uniform1f(this.addr,t),e[0]=t)}function n2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(qe(e,t))return;n.uniform2fv(this.addr,t),Ye(e,t)}}function i2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(n.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(qe(e,t))return;n.uniform3fv(this.addr,t),Ye(e,t)}}function s2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(qe(e,t))return;n.uniform4fv(this.addr,t),Ye(e,t)}}function r2(n,t){const e=this.cache,i=t.elements;if(i===void 0){if(qe(e,t))return;n.uniformMatrix2fv(this.addr,!1,t),Ye(e,t)}else{if(qe(e,i))return;Rm.set(i),n.uniformMatrix2fv(this.addr,!1,Rm),Ye(e,i)}}function o2(n,t){const e=this.cache,i=t.elements;if(i===void 0){if(qe(e,t))return;n.uniformMatrix3fv(this.addr,!1,t),Ye(e,t)}else{if(qe(e,i))return;Cm.set(i),n.uniformMatrix3fv(this.addr,!1,Cm),Ye(e,i)}}function a2(n,t){const e=this.cache,i=t.elements;if(i===void 0){if(qe(e,t))return;n.uniformMatrix4fv(this.addr,!1,t),Ye(e,t)}else{if(qe(e,i))return;Tm.set(i),n.uniformMatrix4fv(this.addr,!1,Tm),Ye(e,i)}}function l2(n,t){const e=this.cache;e[0]!==t&&(n.uniform1i(this.addr,t),e[0]=t)}function c2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(qe(e,t))return;n.uniform2iv(this.addr,t),Ye(e,t)}}function h2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(qe(e,t))return;n.uniform3iv(this.addr,t),Ye(e,t)}}function u2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(qe(e,t))return;n.uniform4iv(this.addr,t),Ye(e,t)}}function d2(n,t){const e=this.cache;e[0]!==t&&(n.uniform1ui(this.addr,t),e[0]=t)}function f2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(n.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(qe(e,t))return;n.uniform2uiv(this.addr,t),Ye(e,t)}}function p2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(n.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(qe(e,t))return;n.uniform3uiv(this.addr,t),Ye(e,t)}}function m2(n,t){const e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(n.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(qe(e,t))return;n.uniform4uiv(this.addr,t),Ye(e,t)}}function sc(n){return n.version===0&&(n.compareFunction=Wx,n.needsUpdate=!0),n}function g2(n,t,e){const i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?r=sc(cv):r=lv,e.setTexture2D(t||r,s)}function x2(n,t,e){const i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),e.setTexture3D(t||dv,s)}function v2(n,t,e){const i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_CUBE_SHADOW?r=sc(hv):r=fv,e.setTextureCube(t||r,s)}function y2(n,t,e){const i=this.cache,s=e.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),e.setTexture2DArray(t||uv,s)}function _2(n){switch(n){case 5126:return e2;case 35664:return n2;case 35665:return i2;case 35666:return s2;case 35674:return r2;case 35675:return o2;case 35676:return a2;case 5124:case 35670:return l2;case 35667:case 35671:return c2;case 35668:case 35672:return h2;case 35669:case 35673:return u2;case 5125:return d2;case 36294:return f2;case 36295:return p2;case 36296:return m2;case 35678:case 36198:case 36298:case 36306:case 35682:return g2;case 35679:case 36299:case 36307:return x2;case 35680:case 36300:case 36308:case 36293:return v2;case 36289:case 36303:case 36311:case 36292:return y2}}function b2(n,t){n.uniform1fv(this.addr,t)}function S2(n,t){const e=$r(t,this.size,2);n.uniform2fv(this.addr,e)}function w2(n,t){const e=$r(t,this.size,3);n.uniform3fv(this.addr,e)}function M2(n,t){const e=$r(t,this.size,4);n.uniform4fv(this.addr,e)}function E2(n,t){const e=$r(t,this.size,4);n.uniformMatrix2fv(this.addr,!1,e)}function A2(n,t){const e=$r(t,this.size,9);n.uniformMatrix3fv(this.addr,!1,e)}function T2(n,t){const e=$r(t,this.size,16);n.uniformMatrix4fv(this.addr,!1,e)}function C2(n,t){n.uniform1iv(this.addr,t)}function R2(n,t){n.uniform2iv(this.addr,t)}function I2(n,t){n.uniform3iv(this.addr,t)}function L2(n,t){n.uniform4iv(this.addr,t)}function P2(n,t){n.uniform1uiv(this.addr,t)}function D2(n,t){n.uniform2uiv(this.addr,t)}function N2(n,t){n.uniform3uiv(this.addr,t)}function k2(n,t){n.uniform4uiv(this.addr,t)}function F2(n,t,e){const i=this.cache,s=t.length,r=ic(e,s);qe(i,r)||(n.uniform1iv(this.addr,r),Ye(i,r));let o;this.type===n.SAMPLER_2D_SHADOW?o=sc(cv):o=lv;for(let a=0;a!==s;++a)e.setTexture2D(t[a]||o,r[a])}function O2(n,t,e){const i=this.cache,s=t.length,r=ic(e,s);qe(i,r)||(n.uniform1iv(this.addr,r),Ye(i,r));for(let o=0;o!==s;++o)e.setTexture3D(t[o]||dv,r[o])}function U2(n,t,e){const i=this.cache,s=t.length,r=ic(e,s);qe(i,r)||(n.uniform1iv(this.addr,r),Ye(i,r));let o;this.type===n.SAMPLER_CUBE_SHADOW?o=sc(hv):o=fv;for(let a=0;a!==s;++a)e.setTextureCube(t[a]||o,r[a])}function B2(n,t,e){const i=this.cache,s=t.length,r=ic(e,s);qe(i,r)||(n.uniform1iv(this.addr,r),Ye(i,r));for(let o=0;o!==s;++o)e.setTexture2DArray(t[o]||uv,r[o])}function z2(n){switch(n){case 5126:return b2;case 35664:return S2;case 35665:return w2;case 35666:return M2;case 35674:return E2;case 35675:return A2;case 35676:return T2;case 5124:case 35670:return C2;case 35667:case 35671:return R2;case 35668:case 35672:return I2;case 35669:case 35673:return L2;case 5125:return P2;case 36294:return D2;case 36295:return N2;case 36296:return k2;case 35678:case 36198:case 36298:case 36306:case 35682:return F2;case 35679:case 36299:case 36307:return O2;case 35680:case 36300:case 36308:case 36293:return U2;case 36289:case 36303:case 36311:case 36292:return B2}}class W2{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=_2(e.type)}}class $2{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=z2(e.type)}}class G2{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){const s=this.seq;for(let r=0,o=s.length;r!==o;++r){const a=s[r];a.setValue(t,e[a.id],i)}}}const bh=/(\w+)(\])?(\[|\.)?/g;function Im(n,t){n.seq.push(t),n.map[t.id]=t}function H2(n,t,e){const i=n.name,s=i.length;for(bh.lastIndex=0;;){const r=bh.exec(i),o=bh.lastIndex;let a=r[1];const l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===s){Im(e,c===void 0?new W2(a,n,t):new $2(a,n,t));break}else{let u=e.map[a];u===void 0&&(u=new G2(a),Im(e,u)),e=u}}}class dl{constructor(t,e){this.seq=[],this.map={};const i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let o=0;o<i;++o){const a=t.getActiveUniform(e,o),l=t.getUniformLocation(e,a.name);H2(a,l,this)}const s=[],r=[];for(const o of this.seq)o.type===t.SAMPLER_2D_SHADOW||o.type===t.SAMPLER_CUBE_SHADOW||o.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(o):r.push(o);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,i,s){const r=this.map[e];r!==void 0&&r.setValue(t,i,s)}setOptional(t,e,i){const s=e[i];s!==void 0&&this.setValue(t,i,s)}static upload(t,e,i,s){for(let r=0,o=e.length;r!==o;++r){const a=e[r],l=i[a.id];l.needsUpdate!==!1&&a.setValue(t,l.value,s)}}static seqWithValue(t,e){const i=[];for(let s=0,r=t.length;s!==r;++s){const o=t[s];o.id in e&&i.push(o)}return i}}function Lm(n,t,e){const i=n.createShader(t);return n.shaderSource(i,e),n.compileShader(i),i}const V2=37297;let X2=0;function q2(n,t){const e=n.split(`
`),i=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let o=s;o<r;o++){const a=o+1;i.push(`${a===t?">":" "} ${a}: ${e[o]}`)}return i.join(`
`)}const Pm=new zt;function Y2(n){Qt._getMatrix(Pm,Qt.workingColorSpace,n);const t=`mat3( ${Pm.elements.map(e=>e.toFixed(4))} )`;switch(Qt.getTransfer(n)){case Ll:return[t,"LinearTransferOETF"];case de:return[t,"sRGBTransferOETF"];default:return Ft("WebGLProgram: Unsupported color space: ",n),[t,"LinearTransferOETF"]}}function Dm(n,t,e){const i=n.getShaderParameter(t,n.COMPILE_STATUS),r=(n.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";const o=/ERROR: 0:(\d+)/.exec(r);if(o){const a=parseInt(o[1]);return e.toUpperCase()+`

`+r+`

`+q2(n.getShaderSource(t),a)}else return r}function K2(n,t){const e=Y2(t);return[`vec4 ${n}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}const Z2={[Ex]:"Linear",[Ax]:"Reinhard",[Tx]:"Cineon",[Cx]:"ACESFilmic",[Ix]:"AgX",[Lx]:"Neutral",[Rx]:"Custom"};function J2(n,t){const e=Z2[t];return e===void 0?(Ft("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+n+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+n+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}const Ba=new W;function j2(){Qt.getLuminanceCoefficients(Ba);const n=Ba.x.toFixed(4),t=Ba.y.toFixed(4),e=Ba.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Q2(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(lo).join(`
`)}function tR(n){const t=[];for(const e in n){const i=n[e];i!==!1&&t.push("#define "+e+" "+i)}return t.join(`
`)}function eR(n,t){const e={},i=n.getProgramParameter(t,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){const r=n.getActiveAttrib(t,s),o=r.name;let a=1;r.type===n.FLOAT_MAT2&&(a=2),r.type===n.FLOAT_MAT3&&(a=3),r.type===n.FLOAT_MAT4&&(a=4),e[o]={type:r.type,location:n.getAttribLocation(t,o),locationSize:a}}return e}function lo(n){return n!==""}function Nm(n,t){const e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return n.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function km(n,t){return n.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}const nR=/^[ \t]*#include +<([\w\d./]+)>/gm;function td(n){return n.replace(nR,iR)}function iR(n,t){const e=Xt[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return td(e)}const sR=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Fm(n){return n.replace(sR,rR)}function rR(n,t,e,i){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Om(n){let t=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?t+=`
#define HIGH_PRECISION`:n.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}const oR={[ol]:"SHADOWMAP_TYPE_PCF",[ao]:"SHADOWMAP_TYPE_VSM"};function aR(n){return oR[n.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}const lR={[Oo]:"ENVMAP_MODE_REFRACTION"};function cR(n){return n.envMap===!1?"ENVMAP_MODE_REFLECTION":lR[n.envMapMode]||"ENVMAP_MODE_REFLECTION"}const hR={[Mx]:"ENVMAP_BLENDING_MULTIPLY",[z1]:"ENVMAP_BLENDING_MIX",[W1]:"ENVMAP_BLENDING_ADD"};function uR(n){return n.envMap===!1?"ENVMAP_BLENDING_NONE":hR[n.combine]||"ENVMAP_BLENDING_NONE"}function dR(n,t,e,i){const s=n.getContext(),r=e.defines;let o=e.vertexShader,a=e.fragmentShader;const l=aR(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=cR(e),u=uR(e),d=Q2(e),f=tR(r),p=s.createProgram();let v,m,g=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(v=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(lo).join(`
`),v.length>0&&(v+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(lo).join(`
`),m.length>0&&(m+=`
`)):(v=[Om(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(lo).join(`
`),m=[Om(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==ki?"#define TONE_MAPPING":"",e.toneMapping!==ki?Xt.tonemapping_pars_fragment:"",e.toneMapping!==ki?J2("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Xt.colorspace_pars_fragment,K2("linearToOutputTexel",e.outputColorSpace),j2(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(lo).join(`
`)),o=td(o),o=Nm(o,e),o=km(o,e),a=td(a),a=Nm(a,e),a=km(a,e),o=Fm(o),a=Fm(a),e.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,v=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+v,m=["#define varying in",e.glslVersion===Yp?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Yp?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);const _=g+v+o,E=g+m+a,w=Lm(s,s.VERTEX_SHADER,_),T=Lm(s,s.FRAGMENT_SHADER,E);s.attachShader(p,w),s.attachShader(p,T),e.index0AttributeName!==void 0?s.bindAttribLocation(p,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(p,0,"position"),s.linkProgram(p);function M(C){if(n.debug.checkShaderErrors){const I=s.getProgramInfoLog(p)||"",L=s.getShaderInfoLog(w)||"",D=s.getShaderInfoLog(T)||"",P=I.trim(),B=L.trim(),H=D.trim();let z=!0,et=!0;if(s.getProgramParameter(p,s.LINK_STATUS)===!1)if(z=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,p,w,T);else{const X=Dm(s,w,"vertex"),q=Dm(s,T,"fragment");ae("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(p,s.VALIDATE_STATUS)+`

Material Name: `+C.name+`
Material Type: `+C.type+`

Program Info Log: `+P+`
`+X+`
`+q)}else P!==""?Ft("WebGLProgram: Program Info Log:",P):(B===""||H==="")&&(et=!1);et&&(C.diagnostics={runnable:z,programLog:P,vertexShader:{log:B,prefix:v},fragmentShader:{log:H,prefix:m}})}s.deleteShader(w),s.deleteShader(T),x=new dl(s,p),y=eR(s,p)}let x;this.getUniforms=function(){return x===void 0&&M(this),x};let y;this.getAttributes=function(){return y===void 0&&M(this),y};let R=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return R===!1&&(R=s.getProgramParameter(p,V2)),R},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(p),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=X2++,this.cacheKey=t,this.usedTimes=1,this.program=p,this.vertexShader=w,this.fragmentShader=T,this}let fR=0;class pR{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){const s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(i)===!1&&(s.add(i),i.usedTimes++),this}remove(t){const e=this.materialCache.get(t);for(const i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){const e=this.materialCache;let i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){const e=this.shaderCache;let i=e.get(t);return i===void 0&&(i=new mR(t),e.set(t,i)),i}}class mR{constructor(t){this.id=fR++,this.code=t,this.usedTimes=0}}function gR(n){return n===zs||n===Rl||n===Il}function xR(n,t,e,i,s,r){const o=new qx,a=new pR,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(x){return l.add(x),x===0?"uv":`uv${x}`}function p(x,y,R,C,I,L){const D=C.fog,P=I.geometry,B=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?C.environment:null,H=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap,z=t.get(x.envMap||B,H),et=d[x.type];let X=i.precision;x.precision!==null&&(X=i.getMaxPrecision(x.precision),X!==x.precision&&Ft("WebGLProgram.getParameters:",x.precision,"not supported, using",X,"instead."));const q=P.morphAttributes.position||P.morphAttributes.normal||P.morphAttributes.color,Z=q!==void 0?q.length:0;let dt=0;P.morphAttributes.position!==void 0&&(dt=1),P.morphAttributes.normal!==void 0&&(dt=2),P.morphAttributes.color!==void 0&&(dt=3);let Mt,K,lt,k;if(et){const bt=hi[et];Mt=bt.vertexShader,K=bt.fragmentShader}else{Mt=x.vertexShader,K=x.fragmentShader;const bt=a.getVertexShaderStage(x),he=a.getFragmentShaderStage(x);a.update(x,bt,he),lt=bt.id,k=he.id}const nt=n.getRenderTarget(),V=n.state.buffers.depth.getReversed(),rt=I.isInstancedMesh===!0,Ct=I.isBatchedMesh===!0,ot=!!x.map,Pt=!!x.matcap,Wt=!!z,_t=Wt&&z.isPMREMTexture===!0,ie=!!x.aoMap,Yt=!!x.lightMap,Ae=!!x.bumpMap&&x.wireframe===!1,ce=!!x.normalMap,sn=!!x.displacementMap,Pe=!!x.emissiveMap,Ke=!!x.metalnessMap,Ze=!!x.roughnessMap,ze=x.anisotropy>0,U=x.clearcoat>0,rn=x.diffuseRoughness>0,xe=x.dispersion>0,pe=x.retroreflectivity>0,vt=x.iridescence>0,we=x.sheen>0,Nt=x.transmission>0,kt=ze&&!!x.anisotropyMap,b=U&&!!x.clearcoatMap,S=U&&!!x.clearcoatNormalMap,O=U&&!!x.clearcoatRoughnessMap,st=rn&&!!x.diffuseRoughnessMap,j=vt&&!!x.iridescenceMap,ct=vt&&!!x.iridescenceThicknessMap,ut=we&&!!x.sheenColorMap,Q=we&&!!x.sheenRoughnessMap,tt=!!x.specularMap,mt=!!x.specularColorMap,N=!!x.specularIntensityMap,it=Nt&&!!x.transmissionMap,J=Nt&&!!x.thicknessMap,gt=!!x.gradientMap,ht=!!x.alphaMap,ft=x.alphaTest>0,Lt=!!x.alphaHash,Vt=!!x.extensions;let at=ki;x.toneMapped&&(nt===null||nt.isXRRenderTarget===!0)&&(at=n.toneMapping);const Dt=_t?z.isCompressedCubeTexture?z.image[0].mipmaps:z.mipmaps:null,Gt={shaderID:et,shaderType:x.type,shaderName:x.name,vertexShader:Mt,fragmentShader:K,defines:x.defines,customVertexShaderID:lt,customFragmentShaderID:k,isRawShaderMaterial:x.isRawShaderMaterial===!0,glslVersion:x.glslVersion,precision:X,batching:Ct,batchingColor:Ct&&I._colorsTexture!==null,instancing:rt,instancingColor:rt&&I.instanceColor!==null,instancingMorph:rt&&I.morphTexture!==null,outputColorSpace:nt===null?n.outputColorSpace:nt.isXRRenderTarget===!0?nt.texture.colorSpace:Qt.workingColorSpace,alphaToCoverage:!!x.alphaToCoverage,map:ot,matcap:Pt,envMap:Wt,envMapMode:Wt&&z.mapping,envMapPMREM:_t,envMapMaxLod:_t?Dt.length-1:null,envMapSize:_t?Dt[0].width:null,aoMap:ie,lightMap:Yt,bumpMap:Ae,normalMap:ce,displacementMap:sn,emissiveMap:Pe,normalMapObjectSpace:ce&&x.normalMapType===H1,normalMapTangentSpace:ce&&x.normalMapType===qp,packedNormalMap:ce&&x.normalMapType===qp&&gR(x.normalMap.format),metalnessMap:Ke,roughnessMap:Ze,anisotropy:ze,anisotropyMap:kt,clearcoat:U,clearcoatMap:b,clearcoatNormalMap:S,clearcoatRoughnessMap:O,diffuseRoughness:rn,diffuseRoughnessMap:st,dispersion:xe,retroreflection:pe,iridescence:vt,iridescenceMap:j,iridescenceThicknessMap:ct,sheen:we,sheenColorMap:ut,sheenRoughnessMap:Q,specularMap:tt,specularColorMap:mt,specularIntensityMap:N,transmission:Nt,transmissionMap:it,thicknessMap:J,gradientMap:gt,opaque:x.transparent===!1&&x.blending===Eo&&x.alphaToCoverage===!1,alphaMap:ht,alphaTest:ft,alphaHash:Lt,combine:x.combine,mapUv:ot&&f(x.map.channel),aoMapUv:ie&&f(x.aoMap.channel),lightMapUv:Yt&&f(x.lightMap.channel),bumpMapUv:Ae&&f(x.bumpMap.channel),normalMapUv:ce&&f(x.normalMap.channel),displacementMapUv:sn&&f(x.displacementMap.channel),emissiveMapUv:Pe&&f(x.emissiveMap.channel),metalnessMapUv:Ke&&f(x.metalnessMap.channel),roughnessMapUv:Ze&&f(x.roughnessMap.channel),anisotropyMapUv:kt&&f(x.anisotropyMap.channel),clearcoatMapUv:b&&f(x.clearcoatMap.channel),clearcoatNormalMapUv:S&&f(x.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:O&&f(x.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:st&&f(x.diffuseRoughnessMap.channel),iridescenceMapUv:j&&f(x.iridescenceMap.channel),iridescenceThicknessMapUv:ct&&f(x.iridescenceThicknessMap.channel),sheenColorMapUv:ut&&f(x.sheenColorMap.channel),sheenRoughnessMapUv:Q&&f(x.sheenRoughnessMap.channel),specularMapUv:tt&&f(x.specularMap.channel),specularColorMapUv:mt&&f(x.specularColorMap.channel),specularIntensityMapUv:N&&f(x.specularIntensityMap.channel),transmissionMapUv:it&&f(x.transmissionMap.channel),thicknessMapUv:J&&f(x.thicknessMap.channel),alphaMapUv:ht&&f(x.alphaMap.channel),vertexTangents:!!P.attributes.tangent&&(ce||ze),vertexNormals:!!P.attributes.normal,vertexColors:x.vertexColors,vertexAlphas:x.vertexColors===!0&&!!P.attributes.color&&P.attributes.color.itemSize===4,pointsUvs:I.isPoints===!0&&!!P.attributes.uv&&(ot||ht),fog:!!D,useFog:x.fog===!0,fogExp2:!!D&&D.isFogExp2,flatShading:x.wireframe===!1&&(x.flatShading===!0||P.attributes.normal===void 0&&ce===!1&&(x.isMeshLambertMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isMeshPhysicalMaterial)),sizeAttenuation:x.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:V,skinning:I.isSkinnedMesh===!0,hasPositionAttribute:P.attributes.position!==void 0,morphTargets:P.morphAttributes.position!==void 0,morphNormals:P.morphAttributes.normal!==void 0,morphColors:P.morphAttributes.color!==void 0,morphTargetsCount:Z,morphTextureStride:dt,numSunLights:y.sun.length,numDirLights:y.directional.length,numPointLights:y.point.length,numSpotLights:y.spot.length,numSpotLightMaps:y.spotLightMap.length,numRectAreaLights:y.rectArea.length,numHemiLights:y.hemi.length,numSunLightShadows:y.sunShadowMap.length,numDirLightShadows:y.directionalShadowMap.length,numPointLightShadows:y.pointShadowMap.length,numSpotLightShadows:y.spotShadowMap.length,numSpotLightShadowsWithMaps:y.numSpotLightShadowsWithMaps,numLightProbes:y.numLightProbes,numLightProbeGrids:L.filter(bt=>bt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:x.dithering,shadowMapEnabled:n.shadowMap.enabled&&R.length>0,shadowMapType:n.shadowMap.type,toneMapping:at,decodeVideoTexture:ot&&x.map.isVideoTexture===!0&&Qt.getTransfer(x.map.colorSpace)===de,decodeVideoTextureEmissive:Pe&&x.emissiveMap.isVideoTexture===!0&&Qt.getTransfer(x.emissiveMap.colorSpace)===de,premultipliedAlpha:x.premultipliedAlpha,doubleSided:x.side===pi,flipSided:x.side===Ve,useDepthPacking:x.depthPacking>=0,depthPacking:x.depthPacking||0,index0AttributeName:x.index0AttributeName,extensionClipCullDistance:Vt&&x.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Vt&&x.extensions.multiDraw===!0||Ct)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:x.customProgramCacheKey()};return Gt.vertexUv1s=l.has(1),Gt.vertexUv2s=l.has(2),Gt.vertexUv3s=l.has(3),l.clear(),Gt}function v(x){const y=[];if(x.shaderID?y.push(x.shaderID):(y.push(x.customVertexShaderID),y.push(x.customFragmentShaderID)),x.defines!==void 0)for(const R in x.defines)y.push(R),y.push(x.defines[R]);return x.isRawShaderMaterial===!1&&(m(y,x),g(y,x),y.push(n.outputColorSpace)),y.push(x.customProgramCacheKey),y.join()}function m(x,y){x.push(y.precision),x.push(y.outputColorSpace),x.push(y.envMapMode),x.push(y.envMapPMREM),x.push(y.envMapMaxLod),x.push(y.envMapSize),x.push(y.mapUv),x.push(y.alphaMapUv),x.push(y.lightMapUv),x.push(y.aoMapUv),x.push(y.bumpMapUv),x.push(y.normalMapUv),x.push(y.displacementMapUv),x.push(y.emissiveMapUv),x.push(y.metalnessMapUv),x.push(y.roughnessMapUv),x.push(y.anisotropyMapUv),x.push(y.clearcoatMapUv),x.push(y.clearcoatNormalMapUv),x.push(y.clearcoatRoughnessMapUv),x.push(y.diffuseRoughnessMapUv),x.push(y.iridescenceMapUv),x.push(y.iridescenceThicknessMapUv),x.push(y.sheenColorMapUv),x.push(y.sheenRoughnessMapUv),x.push(y.specularMapUv),x.push(y.specularColorMapUv),x.push(y.specularIntensityMapUv),x.push(y.transmissionMapUv),x.push(y.thicknessMapUv),x.push(y.combine),x.push(y.fogExp2),x.push(y.sizeAttenuation),x.push(y.morphTargetsCount),x.push(y.numSunLights),x.push(y.numDirLights),x.push(y.numPointLights),x.push(y.numSpotLights),x.push(y.numSpotLightMaps),x.push(y.numHemiLights),x.push(y.numRectAreaLights),x.push(y.numSunLightShadows),x.push(y.numDirLightShadows),x.push(y.numPointLightShadows),x.push(y.numSpotLightShadows),x.push(y.numSpotLightShadowsWithMaps),x.push(y.numLightProbes),x.push(y.numLightProbeGrids),x.push(y.shadowMapType),x.push(y.toneMapping),x.push(y.numClippingPlanes),x.push(y.numClipIntersection),x.push(y.depthPacking)}function g(x,y){o.disableAll(),y.instancing&&o.enable(0),y.instancingColor&&o.enable(1),y.instancingMorph&&o.enable(2),y.matcap&&o.enable(3),y.envMap&&o.enable(4),y.normalMapObjectSpace&&o.enable(5),y.normalMapTangentSpace&&o.enable(6),y.clearcoat&&o.enable(7),y.iridescence&&o.enable(8),y.alphaTest&&o.enable(9),y.vertexColors&&o.enable(10),y.vertexAlphas&&o.enable(11),y.vertexUv1s&&o.enable(12),y.vertexUv2s&&o.enable(13),y.vertexUv3s&&o.enable(14),y.vertexTangents&&o.enable(15),y.anisotropy&&o.enable(16),y.alphaHash&&o.enable(17),y.batching&&o.enable(18),y.dispersion&&o.enable(19),y.retroreflection&&o.enable(24),y.diffuseRoughness&&o.enable(25),y.batchingColor&&o.enable(20),y.gradientMap&&o.enable(21),y.packedNormalMap&&o.enable(22),y.vertexNormals&&o.enable(23),x.push(o.mask),o.disableAll(),y.fog&&o.enable(0),y.useFog&&o.enable(1),y.flatShading&&o.enable(2),y.logarithmicDepthBuffer&&o.enable(3),y.reversedDepthBuffer&&o.enable(4),y.skinning&&o.enable(5),y.morphTargets&&o.enable(6),y.morphNormals&&o.enable(7),y.morphColors&&o.enable(8),y.premultipliedAlpha&&o.enable(9),y.shadowMapEnabled&&o.enable(10),y.doubleSided&&o.enable(11),y.flipSided&&o.enable(12),y.useDepthPacking&&o.enable(13),y.dithering&&o.enable(14),y.transmission&&o.enable(15),y.sheen&&o.enable(16),y.opaque&&o.enable(17),y.pointsUvs&&o.enable(18),y.decodeVideoTexture&&o.enable(19),y.decodeVideoTextureEmissive&&o.enable(20),y.alphaToCoverage&&o.enable(21),y.numLightProbeGrids>0&&o.enable(22),y.hasPositionAttribute&&o.enable(23),x.push(o.mask)}function _(x){const y=d[x.type];let R;if(y){const C=hi[y];R=HE.clone(C.uniforms)}else R=x.uniforms;return R}function E(x,y){let R=h.get(y);return R!==void 0?++R.usedTimes:(R=new dR(n,y,x,s),c.push(R),h.set(y,R)),R}function w(x){if(--x.usedTimes===0){const y=c.indexOf(x);c[y]=c[c.length-1],c.pop(),h.delete(x.cacheKey),x.destroy()}}function T(x){a.remove(x)}function M(){a.dispose()}return{getParameters:p,getProgramCacheKey:v,getUniforms:_,acquireProgram:E,releaseProgram:w,releaseShaderCache:T,programs:c,dispose:M}}function vR(){let n=new WeakMap;function t(o){return n.has(o)}function e(o){let a=n.get(o);return a===void 0&&(a={},n.set(o,a)),a}function i(o){n.delete(o)}function s(o,a,l){n.get(o)[a]=l}function r(){n=new WeakMap}return{has:t,get:e,remove:i,update:s,dispose:r}}function yR(n,t){return n.groupOrder!==t.groupOrder?n.groupOrder-t.groupOrder:n.renderOrder!==t.renderOrder?n.renderOrder-t.renderOrder:n.material.id!==t.material.id?n.material.id-t.material.id:n.materialVariant!==t.materialVariant?n.materialVariant-t.materialVariant:n.z!==t.z?n.z-t.z:n.id-t.id}function Um(n,t){return n.groupOrder!==t.groupOrder?n.groupOrder-t.groupOrder:n.renderOrder!==t.renderOrder?n.renderOrder-t.renderOrder:n.z!==t.z?t.z-n.z:n.id-t.id}function Bm(){const n=[];let t=0;const e=[],i=[],s=[];function r(){t=0,e.length=0,i.length=0,s.length=0}function o(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function a(d,f,p,v,m,g){let _=n[t];return _===void 0?(_={id:d.id,object:d,geometry:f,material:p,materialVariant:o(d),groupOrder:v,renderOrder:d.renderOrder,z:m,group:g},n[t]=_):(_.id=d.id,_.object=d,_.geometry=f,_.material=p,_.materialVariant=o(d),_.groupOrder=v,_.renderOrder=d.renderOrder,_.z=m,_.group=g),t++,_}function l(d,f,p,v,m,g,_){_.reversedDepth===!0&&(m=-m);const E=a(d,f,p,v,m,g);p.transmission>0?i.push(E):p.transparent===!0?s.push(E):e.push(E)}function c(d,f,p,v,m,g){const _=a(d,f,p,v,m,g);p.transmission>0?i.unshift(_):p.transparent===!0?s.unshift(_):e.unshift(_)}function h(d,f){e.length>1&&e.sort(d||yR),i.length>1&&i.sort(f||Um),s.length>1&&s.sort(f||Um)}function u(){for(let d=t,f=n.length;d<f;d++){const p=n[d];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function _R(){let n=new WeakMap;function t(i,s){const r=n.get(i);let o;return r===void 0?(o=new Bm,n.set(i,[o])):s>=r.length?(o=new Bm,r.push(o)):o=r[s],o}function e(){n=new WeakMap}return{get:t,dispose:e}}function bR(){const n={};return{get:function(t){if(n[t.id]!==void 0)return n[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new W,color:new re};break;case"SpotLight":e={position:new W,direction:new W,color:new re,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new W,color:new re,distance:0,decay:0};break;case"HemisphereLight":e={direction:new W,skyColor:new re,groundColor:new re};break;case"RectAreaLight":e={color:new re,position:new W,halfWidth:new W,halfHeight:new W};break}return n[t.id]=e,e}}}function SR(){const n={};return{get:function(t){if(n[t.id]!==void 0)return n[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new $t};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new $t};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new $t,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[t.id]=e,e}}}let wR=0;function MR(n,t){return(t.castShadow?2:0)-(n.castShadow?2:0)+(t.map?1:0)-(n.map?1:0)}function ER(n){const t=new bR,e=SR(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new W);const s=new W,r=new qt,o=new qt;function a(c){let h=0,u=0,d=0;for(let L=0;L<9;L++)i.probe[L].set(0,0,0);let f=0,p=0,v=0,m=0,g=0,_=0,E=0,w=0,T=0,M=0,x=0,y=0,R=0,C=0;c.sort(MR);for(let L=0,D=c.length;L<D;L++){const P=c[L],B=P.color,H=P.intensity,z=P.distance;let et=null;if(P.shadow&&P.shadow.map&&(P.shadow.map.texture.format===zs?et=P.shadow.map.texture:et=P.shadow.map.depthTexture||P.shadow.map.texture),P.isAmbientLight)h+=B.r*H,u+=B.g*H,d+=B.b*H;else if(P.isLightProbe){for(let X=0;X<9;X++)i.probe[X].addScaledVector(P.sh.coefficients[X],H);C++}else if(P.isSunLight){const X=t.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){const q=P.shadow,Z=e.get(P);Z.shadowIntensity=q.intensity,Z.shadowBias=q.bias,Z.shadowNormalBias=q.normalBias,Z.shadowRadius=q.radius,Z.shadowMapSize.copy(q.mapSize).multiply(q.getFrameExtents()),i.sunShadow[p]=Z,i.sunShadowMap[p]=et;const dt=q.getViewportCount();for(let Mt=0;Mt<dt;Mt++)i.sunShadowMatrix[v+Mt]=q.getMatrix(Mt),i.sunShadowCascade[v+Mt]=q._cascadeData[Mt];v+=dt,p++}i.sun[f]=X,f++}else if(P.isDirectionalLight){const X=t.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){const q=P.shadow,Z=e.get(P);Z.shadowIntensity=q.intensity,Z.shadowBias=q.bias,Z.shadowNormalBias=q.normalBias,Z.shadowRadius=q.radius,Z.shadowMapSize=q.mapSize,i.directionalShadow[m]=Z,i.directionalShadowMap[m]=et,i.directionalShadowMatrix[m]=P.shadow.matrix,T++}i.directional[m]=X,m++}else if(P.isSpotLight){const X=t.get(P);X.position.setFromMatrixPosition(P.matrixWorld),X.color.copy(B).multiplyScalar(H),X.distance=z,X.coneCos=Math.cos(P.angle),X.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),X.decay=P.decay,i.spot[_]=X;const q=P.shadow;if(P.map&&(i.spotLightMap[y]=P.map,y++,q.updateMatrices(P),P.castShadow&&R++),i.spotLightMatrix[_]=q.matrix,P.castShadow){const Z=e.get(P);Z.shadowIntensity=q.intensity,Z.shadowBias=q.bias,Z.shadowNormalBias=q.normalBias,Z.shadowRadius=q.radius,Z.shadowMapSize=q.mapSize,i.spotShadow[_]=Z,i.spotShadowMap[_]=et,x++}_++}else if(P.isRectAreaLight){const X=t.get(P);X.color.copy(B).multiplyScalar(H),X.halfWidth.set(P.width*.5,0,0),X.halfHeight.set(0,P.height*.5,0),i.rectArea[E]=X,E++}else if(P.isPointLight){const X=t.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),X.distance=P.distance,X.decay=P.decay,P.castShadow){const q=P.shadow,Z=e.get(P);Z.shadowIntensity=q.intensity,Z.shadowBias=q.bias,Z.shadowNormalBias=q.normalBias,Z.shadowRadius=q.radius,Z.shadowMapSize=q.mapSize,Z.shadowCameraNear=q.camera.near,Z.shadowCameraFar=q.camera.far,i.pointShadow[g]=Z,i.pointShadowMap[g]=et,i.pointShadowMatrix[g]=P.shadow.matrix,M++}i.point[g]=X,g++}else if(P.isHemisphereLight){const X=t.get(P);X.skyColor.copy(P.color).multiplyScalar(H),X.groundColor.copy(P.groundColor).multiplyScalar(H),i.hemi[w]=X,w++}}E>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=St.LTC_FLOAT_1,i.rectAreaLTC2=St.LTC_FLOAT_2):(i.rectAreaLTC1=St.LTC_HALF_1,i.rectAreaLTC2=St.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=d;const I=i.hash;(I.sunLength!==f||I.directionalLength!==m||I.pointLength!==g||I.spotLength!==_||I.rectAreaLength!==E||I.hemiLength!==w||I.numSunShadows!==p||I.numDirectionalShadows!==T||I.numPointShadows!==M||I.numSpotShadows!==x||I.numSpotMaps!==y||I.numLightProbes!==C)&&(i.sun.length=f,i.directional.length=m,i.spot.length=_,i.rectArea.length=E,i.point.length=g,i.hemi.length=w,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=v,i.sunShadowCascade.length=v,i.directionalShadow.length=T,i.directionalShadowMap.length=T,i.directionalShadowMatrix.length=T,i.pointShadow.length=M,i.pointShadowMap.length=M,i.pointShadowMatrix.length=M,i.spotShadow.length=x,i.spotShadowMap.length=x,i.spotLightMatrix.length=x+y-R,i.spotLightMap.length=y,i.numSpotLightShadowsWithMaps=R,i.numLightProbes=C,I.sunLength=f,I.directionalLength=m,I.pointLength=g,I.spotLength=_,I.rectAreaLength=E,I.hemiLength=w,I.numSunShadows=p,I.numDirectionalShadows=T,I.numPointShadows=M,I.numSpotShadows=x,I.numSpotMaps=y,I.numLightProbes=C,i.version=wR++)}function l(c,h){let u=0,d=0,f=0,p=0,v=0,m=0;const g=h.matrixWorldInverse;for(let _=0,E=c.length;_<E;_++){const w=c[_];if(w.isSunLight){const T=i.sun[u];T.direction.setFromMatrixPosition(w.matrixWorld),T.direction.transformDirection(g),u++}else if(w.isDirectionalLight){const T=i.directional[d];T.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),d++}else if(w.isSpotLight){const T=i.spot[p];T.position.setFromMatrixPosition(w.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),p++}else if(w.isRectAreaLight){const T=i.rectArea[v];T.position.setFromMatrixPosition(w.matrixWorld),T.position.applyMatrix4(g),o.identity(),r.copy(w.matrixWorld),r.premultiply(g),o.extractRotation(r),T.halfWidth.set(w.width*.5,0,0),T.halfHeight.set(0,w.height*.5,0),T.halfWidth.applyMatrix4(o),T.halfHeight.applyMatrix4(o),v++}else if(w.isPointLight){const T=i.point[f];T.position.setFromMatrixPosition(w.matrixWorld),T.position.applyMatrix4(g),f++}else if(w.isHemisphereLight){const T=i.hemi[m];T.direction.setFromMatrixPosition(w.matrixWorld),T.direction.transformDirection(g),m++}}}return{setup:a,setupView:l,state:i}}function zm(n){const t=new ER(n),e=[],i=[],s=[];function r(u){h.camera=u,e.length=0,i.length=0,s.length=0}function o(u){u.isLightProbeGrid?s.push(u):e.push(u)}function a(u){i.push(u)}function l(){t.setup(e),s.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){t.setupView(e,u)}const h={lightsArray:e,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:o,pushShadow:a}}function AR(n){let t=new WeakMap;function e(s,r=0){const o=t.get(s);let a;return o===void 0?(a=new zm(n),t.set(s,[a])):r>=o.length?(a=new zm(n),o.push(a)):a=o[r],a}function i(){t=new WeakMap}return{get:e,dispose:i}}const TR=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,CR=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,RR=[new W(1,0,0),new W(-1,0,0),new W(0,1,0),new W(0,-1,0),new W(0,0,1),new W(0,0,-1)],IR=[new W(0,-1,0),new W(0,-1,0),new W(0,0,1),new W(0,0,-1),new W(0,-1,0),new W(0,-1,0)],Wm=new qt,to=new W,Sh=new W;function LR(n,t,e){let i=new Nl;const s=new $t,r=new $t,o=new be,a=new YE,l=new KE,c={},h=e.maxTextureSize,u={[Bs]:Ve,[Ve]:Bs,[pi]:pi},d=new nn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new $t},radius:{value:4}},vertexShader:TR,fragmentShader:CR}),f=d.clone();f.defines.HORIZONTAL_PASS=1;const p=new en;p.setAttribute("position",new Oi(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const v=new Xe(p,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ol;let g=this.type;this.render=function(M,x,y){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||M.length===0)return;this.type===b1&&(Ft("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ol);const R=n.getRenderTarget(),C=n.getActiveCubeFace(),I=n.getActiveMipmapLevel(),L=n.state;L.setBlending(wr),L.buffers.depth.getReversed()===!0?L.buffers.color.setClear(0,0,0,0):L.buffers.color.setClear(1,1,1,1),L.buffers.depth.setTest(!0),L.setScissorTest(!1);const D=g!==this.type;D&&x.traverse(function(P){P.material&&(Array.isArray(P.material)?P.material.forEach(B=>B.needsUpdate=!0):P.material.needsUpdate=!0)});for(let P=0,B=M.length;P<B;P++){const H=M[P],z=H.shadow;if(z===void 0){Ft("WebGLShadowMap:",H,"has no shadow.");continue}if(z.autoUpdate===!1&&z.needsUpdate===!1)continue;s.copy(z.mapSize);const et=z.getFrameExtents();s.multiply(et),r.copy(z.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/et.x),s.x=r.x*et.x,z.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/et.y),s.y=r.y*et.y,z.mapSize.y=r.y));const X=n.state.buffers.depth.getReversed();if(z.camera._reversedDepth=X,z.map===null||D===!0){if(z.map!==null&&(z.map.depthTexture!==null&&(z.map.depthTexture.dispose(),z.map.depthTexture=null),z.map.dispose()),this.type===ao){if(H.isPointLight){Ft("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}z.map=new ni(s.x,s.y,{format:zs,type:xi,minFilter:yn,magFilter:yn,generateMipmaps:!1}),z.map.texture.name=H.name+".shadowMap",z.map.depthTexture=new Pr(s.x,s.y,On),z.map.depthTexture.name=H.name+".shadowMapDepth",z.map.depthTexture.format=cs,z.map.depthTexture.compareFunction=null,z.map.depthTexture.minFilter=Ce,z.map.depthTexture.magFilter=Ce}else H.isPointLight?(z.map=new Jd(s.x),z.map.depthTexture=new Qx(s.x,gi)):(z.map=new ni(s.x,s.y),z.map.depthTexture=new Pr(s.x,s.y,gi)),z.map.depthTexture.name=H.name+".shadowMap",z.map.depthTexture.format=cs,this.type===ol?(z.map.depthTexture.compareFunction=X?zx:Bx,z.map.depthTexture.minFilter=yn,z.map.depthTexture.magFilter=yn):(z.map.depthTexture.compareFunction=null,z.map.depthTexture.minFilter=Ce,z.map.depthTexture.magFilter=Ce);z.camera.updateProjectionMatrix()}z.map.isWebGLCubeRenderTarget!==!0&&(z.map.width!==s.x||z.map.height!==s.y)&&z.map.setSize(s.x,s.y);const q=z.map.isWebGLCubeRenderTarget?6:z.getViewportCount();H.isPointLight!==!0&&z.updateMatrices(H,y);const Z=(z.camera.layers.mask&4294967294)!==0?z.camera.layers:y.layers;for(let dt=0;dt<q;dt++){const Mt=z.getCamera(dt);if(H.isPointLight){const K=z.camera,lt=z.matrix,k=H.distance||K.far;k!==K.far&&(K.far=k,K.updateProjectionMatrix()),to.setFromMatrixPosition(H.matrixWorld),K.position.copy(to),Sh.copy(K.position),Sh.add(RR[dt]),K.up.copy(IR[dt]),K.lookAt(Sh),K.updateMatrixWorld(),lt.makeTranslation(-to.x,-to.y,-to.z),Wm.multiplyMatrices(K.projectionMatrix,K.matrixWorldInverse),z._frustum.setFromProjectionMatrix(Wm,K.coordinateSystem,K.reversedDepth)}if(z.map.isWebGLCubeRenderTarget)n.setRenderTarget(z.map,dt),n.clear();else{dt===0&&(n.setRenderTarget(z.map),n.clear());const K=z.getViewport(dt);o.set(r.x*K.x,r.y*K.y,r.x*K.z,r.y*K.w),L.viewport(o)}i=z.getFrustum(dt),w(x,y,Mt,H,Z,this.type)}z.isPointLightShadow!==!0&&this.type===ao&&_(z,y),z.needsUpdate=!1}g=this.type,m.needsUpdate=!1,n.setRenderTarget(R,C,I)};function _(M,x){const y=t.update(v);d.defines.VSM_SAMPLES!==M.blurSamples&&(d.defines.VSM_SAMPLES=M.blurSamples,f.defines.VSM_SAMPLES=M.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),M.mapPass===null?M.mapPass=new ni(s.x,s.y,{format:zs,type:xi}):(M.mapPass.width!==M.map.width||M.mapPass.height!==M.map.height)&&M.mapPass.setSize(M.map.width,M.map.height),d.uniforms.shadow_pass.value=M.map.depthTexture,d.uniforms.resolution.value.set(M.map.width,M.map.height),d.uniforms.radius.value=M.radius,n.setRenderTarget(M.mapPass),n.clear(),n.renderBufferDirect(x,null,y,d,v,null),f.uniforms.shadow_pass.value=M.mapPass.texture,f.uniforms.resolution.value.set(M.map.width,M.map.height),f.uniforms.radius.value=M.radius,n.setRenderTarget(M.map),n.clear(),n.renderBufferDirect(x,null,y,f,v,null)}function E(M,x,y,R){let C=null;const I=y.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(I!==void 0)C=I;else if(C=y.isPointLight===!0?l:a,n.localClippingEnabled&&x.clipShadows===!0&&Array.isArray(x.clippingPlanes)&&x.clippingPlanes.length!==0||x.displacementMap&&x.displacementScale!==0||x.alphaMap&&x.alphaTest>0||x.map&&x.alphaTest>0||x.alphaToCoverage===!0){const L=C.uuid,D=x.uuid;let P=c[L];P===void 0&&(P={},c[L]=P);let B=P[D];B===void 0&&(B=C.clone(),P[D]=B,x.addEventListener("dispose",T)),C=B}if(C.visible=x.visible,C.wireframe=x.wireframe,R===ao?C.side=x.shadowSide!==null?x.shadowSide:x.side:C.side=x.shadowSide!==null?x.shadowSide:u[x.side],C.alphaMap=x.alphaMap,C.alphaTest=x.alphaToCoverage===!0?.5:x.alphaTest,C.map=x.map,C.clipShadows=x.clipShadows,C.clippingPlanes=x.clippingPlanes,C.clipIntersection=x.clipIntersection,C.displacementMap=x.displacementMap,C.displacementScale=x.displacementScale,C.displacementBias=x.displacementBias,C.wireframeLinewidth=x.wireframeLinewidth,C.linewidth=x.linewidth,y.isPointLight===!0&&C.isMeshDistanceMaterial===!0){const L=n.properties.get(C);L.light=y}return C}function w(M,x,y,R,C,I){if(M.visible===!1)return;if(M.layers.test(C)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&I===ao)&&(!M.frustumCulled||M.intersectsFrustum(i))){M.modelViewMatrix.multiplyMatrices(y.matrixWorldInverse,M.matrixWorld);const P=t.update(M),B=M.material;if(Array.isArray(B)){const H=P.groups;for(let z=0,et=H.length;z<et;z++){const X=H[z],q=B[X.materialIndex];if(q&&q.visible){const Z=E(M,q,R,I);M.onBeforeShadow(n,M,x,y,P,Z,X),n.renderBufferDirect(y,null,P,Z,M,X),M.onAfterShadow(n,M,x,y,P,Z,X)}}}else if(B.visible){const H=E(M,B,R,I);M.onBeforeShadow(n,M,x,y,P,H,null),n.renderBufferDirect(y,null,P,H,M,null),M.onAfterShadow(n,M,x,y,P,H,null)}}const D=M.children;for(let P=0,B=D.length;P<B;P++)w(D[P],x,y,R,C,I)}function T(M){M.target.removeEventListener("dispose",T);for(const y in c){const R=c[y],C=M.target.uuid;C in R&&(R[C].dispose(),delete R[C])}}}function PR(n,t){function e(){let N=!1;const it=new be;let J=null;const gt=new be(0,0,0,0);return{setMask:function(ht){J!==ht&&!N&&(n.colorMask(ht,ht,ht,ht),J=ht)},setLocked:function(ht){N=ht},setClear:function(ht,ft,Lt,Vt,at){at===!0&&(ht*=Vt,ft*=Vt,Lt*=Vt),it.set(ht,ft,Lt,Vt),gt.equals(it)===!1&&(n.clearColor(ht,ft,Lt,Vt),gt.copy(it))},reset:function(){N=!1,J=null,gt.set(-1,0,0,0)}}}function i(){let N=!1,it=!1,J=null,gt=null,ht=null;return{setReversed:function(ft){if(it!==ft){const Lt=t.get("EXT_clip_control");ft?Lt.clipControlEXT(Lt.LOWER_LEFT_EXT,Lt.ZERO_TO_ONE_EXT):Lt.clipControlEXT(Lt.LOWER_LEFT_EXT,Lt.NEGATIVE_ONE_TO_ONE_EXT),it=ft;const Vt=ht;ht=null,this.setClear(Vt)}},getReversed:function(){return it},setTest:function(ft){ft?V(n.DEPTH_TEST):rt(n.DEPTH_TEST)},setMask:function(ft){J!==ft&&!N&&(n.depthMask(ft),J=ft)},setFunc:function(ft){if(it&&(ft=nE[ft]),gt!==ft){switch(ft){case du:n.depthFunc(n.NEVER);break;case fu:n.depthFunc(n.ALWAYS);break;case pu:n.depthFunc(n.LESS);break;case Fo:n.depthFunc(n.LEQUAL);break;case mu:n.depthFunc(n.EQUAL);break;case gu:n.depthFunc(n.GEQUAL);break;case xu:n.depthFunc(n.GREATER);break;case vu:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}gt=ft}},setLocked:function(ft){N=ft},setClear:function(ft){ht!==ft&&(ht=ft,it&&(ft=1-ft),n.clearDepth(ft))},reset:function(){N=!1,J=null,gt=null,ht=null,it=!1}}}function s(){let N=!1,it=null,J=null,gt=null,ht=null,ft=null,Lt=null,Vt=null,at=null;return{setTest:function(Dt){N||(Dt?V(n.STENCIL_TEST):rt(n.STENCIL_TEST))},setMask:function(Dt){it!==Dt&&!N&&(n.stencilMask(Dt),it=Dt)},setFunc:function(Dt,Gt,bt){(J!==Dt||gt!==Gt||ht!==bt)&&(n.stencilFunc(Dt,Gt,bt),J=Dt,gt=Gt,ht=bt)},setOp:function(Dt,Gt,bt){(ft!==Dt||Lt!==Gt||Vt!==bt)&&(n.stencilOp(Dt,Gt,bt),ft=Dt,Lt=Gt,Vt=bt)},setLocked:function(Dt){N=Dt},setClear:function(Dt){at!==Dt&&(n.clearStencil(Dt),at=Dt)},reset:function(){N=!1,it=null,J=null,gt=null,ht=null,ft=null,Lt=null,Vt=null,at=null}}}const r=new e,o=new i,a=new s;let l={};const c=new WeakMap;let h={},u={},d={},f=new WeakMap,p=[],v=null,m=!1,g=null,_=null,E=null,w=null,T=null,M=null,x=null,y=new re(0,0,0),R=0,C=!1,I=null,L=null,D=null,P=null,B=null;const H=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let z=!1,et=0;const X=n.getParameter(n.VERSION);X.indexOf("WebGL")!==-1?(et=parseFloat(/^WebGL (\d)/.exec(X)[1]),z=et>=1):X.indexOf("OpenGL ES")!==-1&&(et=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),z=et>=2);let q=null,Z={};const dt=n.getParameter(n.SCISSOR_BOX),Mt=n.getParameter(n.VIEWPORT),K=new be().fromArray(dt),lt=new be().fromArray(Mt);function k(N,it,J,gt){const ht=new Uint8Array(4),ft=n.createTexture();n.bindTexture(N,ft),n.texParameteri(N,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(N,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let Lt=0;Lt<J;Lt++)N===n.TEXTURE_3D||N===n.TEXTURE_2D_ARRAY?n.texImage3D(it,0,n.RGBA,1,1,gt,0,n.RGBA,n.UNSIGNED_BYTE,ht):n.texImage2D(it+Lt,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,ht);return ft}const nt={};nt[n.TEXTURE_2D]=k(n.TEXTURE_2D,n.TEXTURE_2D,1),nt[n.TEXTURE_CUBE_MAP]=k(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),nt[n.TEXTURE_2D_ARRAY]=k(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),nt[n.TEXTURE_3D]=k(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),V(n.DEPTH_TEST),o.setFunc(Fo),Ae(!1),ce(Gp),V(n.CULL_FACE),ie(wr);function V(N){h[N]!==!0&&(n.enable(N),h[N]=!0)}function rt(N){h[N]!==!1&&(n.disable(N),h[N]=!1)}function Ct(N,it){return d[N]!==it?(n.bindFramebuffer(N,it),d[N]=it,N===n.DRAW_FRAMEBUFFER&&(d[n.FRAMEBUFFER]=it),N===n.FRAMEBUFFER&&(d[n.DRAW_FRAMEBUFFER]=it),!0):!1}function ot(N,it){let J=p,gt=!1;if(N){J=f.get(it),J===void 0&&(J=[],f.set(it,J));const ht=N.textures;if(J.length!==ht.length||J[0]!==n.COLOR_ATTACHMENT0){for(let ft=0,Lt=ht.length;ft<Lt;ft++)J[ft]=n.COLOR_ATTACHMENT0+ft;J.length=ht.length,gt=!0}}else J[0]!==n.BACK&&(J[0]=n.BACK,gt=!0);gt&&n.drawBuffers(J)}function Pt(N){return v!==N?(n.useProgram(N),v=N,!0):!1}const Wt={[dr]:n.FUNC_ADD,[w1]:n.FUNC_SUBTRACT,[M1]:n.FUNC_REVERSE_SUBTRACT};Wt[E1]=n.MIN,Wt[A1]=n.MAX;const _t={[T1]:n.ZERO,[C1]:n.ONE,[R1]:n.SRC_COLOR,[Sx]:n.SRC_ALPHA,[k1]:n.SRC_ALPHA_SATURATE,[D1]:n.DST_COLOR,[L1]:n.DST_ALPHA,[I1]:n.ONE_MINUS_SRC_COLOR,[wx]:n.ONE_MINUS_SRC_ALPHA,[N1]:n.ONE_MINUS_DST_COLOR,[P1]:n.ONE_MINUS_DST_ALPHA,[F1]:n.CONSTANT_COLOR,[O1]:n.ONE_MINUS_CONSTANT_COLOR,[U1]:n.CONSTANT_ALPHA,[B1]:n.ONE_MINUS_CONSTANT_ALPHA};function ie(N,it,J,gt,ht,ft,Lt,Vt,at,Dt){if(N===wr){m===!0&&(rt(n.BLEND),m=!1);return}if(m===!1&&(V(n.BLEND),m=!0),N!==S1){if(N!==g||Dt!==C){if((_!==dr||T!==dr)&&(n.blendEquation(n.FUNC_ADD),_=dr,T=dr),Dt)switch(N){case Eo:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Hp:n.blendFunc(n.ONE,n.ONE);break;case Vp:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case Xp:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:ae("WebGLState: Invalid blending: ",N);break}else switch(N){case Eo:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case Hp:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case Vp:ae("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Xp:ae("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:ae("WebGLState: Invalid blending: ",N);break}E=null,w=null,M=null,x=null,y.set(0,0,0),R=0,g=N,C=Dt}return}ht=ht||it,ft=ft||J,Lt=Lt||gt,(it!==_||ht!==T)&&(n.blendEquationSeparate(Wt[it],Wt[ht]),_=it,T=ht),(J!==E||gt!==w||ft!==M||Lt!==x)&&(n.blendFuncSeparate(_t[J],_t[gt],_t[ft],_t[Lt]),E=J,w=gt,M=ft,x=Lt),(Vt.equals(y)===!1||at!==R)&&(n.blendColor(Vt.r,Vt.g,Vt.b,at),y.copy(Vt),R=at),g=N,C=!1}function Yt(N,it){N.side===pi?rt(n.CULL_FACE):V(n.CULL_FACE);let J=N.side===Ve;it&&(J=!J),Ae(J),N.blending===Eo&&N.transparent===!1?ie(wr):ie(N.blending,N.blendEquation,N.blendSrc,N.blendDst,N.blendEquationAlpha,N.blendSrcAlpha,N.blendDstAlpha,N.blendColor,N.blendAlpha,N.premultipliedAlpha),o.setFunc(N.depthFunc),o.setTest(N.depthTest),o.setMask(N.depthWrite),r.setMask(N.colorWrite);const gt=N.stencilWrite;a.setTest(gt),gt&&(a.setMask(N.stencilWriteMask),a.setFunc(N.stencilFunc,N.stencilRef,N.stencilFuncMask),a.setOp(N.stencilFail,N.stencilZFail,N.stencilZPass)),Pe(N.polygonOffset,N.polygonOffsetFactor,N.polygonOffsetUnits),N.alphaToCoverage===!0?V(n.SAMPLE_ALPHA_TO_COVERAGE):rt(n.SAMPLE_ALPHA_TO_COVERAGE)}function Ae(N){I!==N&&(N?n.frontFace(n.CW):n.frontFace(n.CCW),I=N)}function ce(N){N!==y1?(V(n.CULL_FACE),N!==L&&(N===Gp?n.cullFace(n.BACK):N===_1?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):rt(n.CULL_FACE),L=N}function sn(N){N!==D&&(z&&n.lineWidth(N),D=N)}function Pe(N,it,J){N?(V(n.POLYGON_OFFSET_FILL),(P!==it||B!==J)&&(P=it,B=J,o.getReversed()&&(it=-it,J=-J),n.polygonOffset(it,J))):rt(n.POLYGON_OFFSET_FILL)}function Ke(N){N?V(n.SCISSOR_TEST):rt(n.SCISSOR_TEST)}function Ze(N){N===void 0&&(N=n.TEXTURE0+H-1),q!==N&&(n.activeTexture(N),q=N)}function ze(N,it,J){J===void 0&&(q===null?J=n.TEXTURE0+H-1:J=q);let gt=Z[J];gt===void 0&&(gt={type:void 0,texture:void 0},Z[J]=gt),(gt.type!==N||gt.texture!==it)&&(q!==J&&(n.activeTexture(J),q=J),n.bindTexture(N,it||nt[N]),gt.type=N,gt.texture=it)}function U(){const N=Z[q];N!==void 0&&N.type!==void 0&&(n.bindTexture(N.type,null),N.type=void 0,N.texture=void 0)}function rn(){try{n.compressedTexImage2D(...arguments)}catch(N){ae("WebGLState:",N)}}function xe(){try{n.compressedTexImage3D(...arguments)}catch(N){ae("WebGLState:",N)}}function pe(){try{n.texSubImage2D(...arguments)}catch(N){ae("WebGLState:",N)}}function vt(){try{n.texSubImage3D(...arguments)}catch(N){ae("WebGLState:",N)}}function we(){try{n.compressedTexSubImage2D(...arguments)}catch(N){ae("WebGLState:",N)}}function Nt(){try{n.compressedTexSubImage3D(...arguments)}catch(N){ae("WebGLState:",N)}}function kt(){try{n.texStorage2D(...arguments)}catch(N){ae("WebGLState:",N)}}function b(){try{n.texStorage3D(...arguments)}catch(N){ae("WebGLState:",N)}}function S(){try{n.texImage2D(...arguments)}catch(N){ae("WebGLState:",N)}}function O(){try{n.texImage3D(...arguments)}catch(N){ae("WebGLState:",N)}}function st(N){return u[N]!==void 0?u[N]:n.getParameter(N)}function j(N,it){u[N]!==it&&(n.pixelStorei(N,it),u[N]=it)}function ct(N){K.equals(N)===!1&&(n.scissor(N.x,N.y,N.z,N.w),K.copy(N))}function ut(N){lt.equals(N)===!1&&(n.viewport(N.x,N.y,N.z,N.w),lt.copy(N))}function Q(N,it){let J=c.get(it);J===void 0&&(J=new WeakMap,c.set(it,J));let gt=J.get(N);gt===void 0&&(gt=n.getUniformBlockIndex(it,N.name),n.uniformBlockBinding(it,gt,gt),J.set(N,gt))}function tt(N,it,J){const ht=c.get(it).get(N);l[ht]!==J&&(n.bindBufferBase(n.UNIFORM_BUFFER,ht,J),l[ht]=J)}function mt(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),o.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),n.pixelStorei(n.PACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.BROWSER_DEFAULT_WEBGL),n.pixelStorei(n.PACK_ROW_LENGTH,0),n.pixelStorei(n.PACK_SKIP_PIXELS,0),n.pixelStorei(n.PACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_ROW_LENGTH,0),n.pixelStorei(n.UNPACK_IMAGE_HEIGHT,0),n.pixelStorei(n.UNPACK_SKIP_PIXELS,0),n.pixelStorei(n.UNPACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_SKIP_IMAGES,0),h={},u={},q=null,Z={},d={},l={},f=new WeakMap,p=[],v=null,m=!1,g=null,_=null,E=null,w=null,T=null,M=null,x=null,y=new re(0,0,0),R=0,C=!1,I=null,L=null,D=null,P=null,B=null,K.set(0,0,n.canvas.width,n.canvas.height),lt.set(0,0,n.canvas.width,n.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:V,disable:rt,bindFramebuffer:Ct,drawBuffers:ot,useProgram:Pt,setBlending:ie,setMaterial:Yt,setFlipSided:Ae,setCullFace:ce,setLineWidth:sn,setPolygonOffset:Pe,setScissorTest:Ke,activeTexture:Ze,bindTexture:ze,unbindTexture:U,compressedTexImage2D:rn,compressedTexImage3D:xe,texImage2D:S,texImage3D:O,pixelStorei:j,getParameter:st,updateUBOMapping:Q,uniformBlockBinding:tt,texStorage2D:kt,texStorage3D:b,texSubImage2D:pe,texSubImage3D:vt,compressedTexSubImage2D:we,compressedTexSubImage3D:Nt,scissor:ct,viewport:ut,reset:mt}}function DR(n,t,e,i,s,r,o){const a=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new $t,h=new WeakMap,u=new Set;let d;const f=new WeakMap,p=new Set,v=new FinalizationRegistry(b=>p.delete(b));let m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(b,S){return m?new OffscreenCanvas(b,S):Dl("canvas")}function _(b,S,O){let st=1;const j=kt(b);if((j.width>O||j.height>O)&&(st=O/Math.max(j.width,j.height)),st<1)if(typeof HTMLImageElement<"u"&&b instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&b instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&b instanceof ImageBitmap||typeof VideoFrame<"u"&&b instanceof VideoFrame){const ct=Math.floor(st*j.width),ut=Math.floor(st*j.height);d===void 0&&(d=g(ct,ut));const Q=S?g(ct,ut):d;return Q.width=ct,Q.height=ut,Q.getContext("2d").drawImage(b,0,0,ct,ut),Ft("WebGLRenderer: Texture has been resized from ("+j.width+"x"+j.height+") to ("+ct+"x"+ut+")."),Q}else return"data"in b&&Ft("WebGLRenderer: Image in DataTexture is too big ("+j.width+"x"+j.height+")."),b;return b}function E(b){return b.generateMipmaps}function w(b){n.generateMipmap(b)}function T(b){return b.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:b.isWebGL3DRenderTarget?n.TEXTURE_3D:b.isWebGLArrayRenderTarget||b.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function M(b,S,O,st,j,ct=!1){if(b!==null){if(n[b]!==void 0)return n[b];Ft("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+b+"'")}let ut;st&&(ut=t.get("EXT_texture_norm16"),ut||Ft("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let Q=S;if(S===n.RED&&(O===n.FLOAT&&(Q=n.R32F),O===n.HALF_FLOAT&&(Q=n.R16F),O===n.UNSIGNED_BYTE&&(Q=n.R8),O===n.UNSIGNED_SHORT&&ut&&(Q=ut.R16_EXT),O===n.SHORT&&ut&&(Q=ut.R16_SNORM_EXT)),S===n.RED_INTEGER&&(O===n.UNSIGNED_BYTE&&(Q=n.R8UI),O===n.UNSIGNED_SHORT&&(Q=n.R16UI),O===n.UNSIGNED_INT&&(Q=n.R32UI),O===n.BYTE&&(Q=n.R8I),O===n.SHORT&&(Q=n.R16I),O===n.INT&&(Q=n.R32I)),S===n.RG&&(O===n.FLOAT&&(Q=n.RG32F),O===n.HALF_FLOAT&&(Q=n.RG16F),O===n.UNSIGNED_BYTE&&(Q=n.RG8),O===n.UNSIGNED_SHORT&&ut&&(Q=ut.RG16_EXT),O===n.SHORT&&ut&&(Q=ut.RG16_SNORM_EXT)),S===n.RG_INTEGER&&(O===n.UNSIGNED_BYTE&&(Q=n.RG8UI),O===n.UNSIGNED_SHORT&&(Q=n.RG16UI),O===n.UNSIGNED_INT&&(Q=n.RG32UI),O===n.BYTE&&(Q=n.RG8I),O===n.SHORT&&(Q=n.RG16I),O===n.INT&&(Q=n.RG32I)),S===n.RGB_INTEGER&&(O===n.UNSIGNED_BYTE&&(Q=n.RGB8UI),O===n.UNSIGNED_SHORT&&(Q=n.RGB16UI),O===n.UNSIGNED_INT&&(Q=n.RGB32UI),O===n.BYTE&&(Q=n.RGB8I),O===n.SHORT&&(Q=n.RGB16I),O===n.INT&&(Q=n.RGB32I)),S===n.RGBA_INTEGER&&(O===n.UNSIGNED_BYTE&&(Q=n.RGBA8UI),O===n.UNSIGNED_SHORT&&(Q=n.RGBA16UI),O===n.UNSIGNED_INT&&(Q=n.RGBA32UI),O===n.BYTE&&(Q=n.RGBA8I),O===n.SHORT&&(Q=n.RGBA16I),O===n.INT&&(Q=n.RGBA32I)),S===n.RGB&&(O===n.UNSIGNED_SHORT&&ut&&(Q=ut.RGB16_EXT),O===n.SHORT&&ut&&(Q=ut.RGB16_SNORM_EXT),O===n.UNSIGNED_INT_5_9_9_9_REV&&(Q=n.RGB9_E5),O===n.UNSIGNED_INT_10F_11F_11F_REV&&(Q=n.R11F_G11F_B10F)),S===n.RGBA){const tt=ct?Ll:Qt.getTransfer(j);O===n.FLOAT&&(Q=n.RGBA32F),O===n.HALF_FLOAT&&(Q=n.RGBA16F),O===n.UNSIGNED_BYTE&&(Q=tt===de?n.SRGB8_ALPHA8:n.RGBA8),O===n.UNSIGNED_SHORT&&ut&&(Q=ut.RGBA16_EXT),O===n.SHORT&&ut&&(Q=ut.RGBA16_SNORM_EXT),O===n.UNSIGNED_SHORT_4_4_4_4&&(Q=n.RGBA4),O===n.UNSIGNED_SHORT_5_5_5_1&&(Q=n.RGB5_A1)}return(Q===n.R16F||Q===n.R32F||Q===n.RG16F||Q===n.RG32F||Q===n.RGBA16F||Q===n.RGBA32F)&&t.get("EXT_color_buffer_float"),Q}function x(b,S){let O;return b?S===null||S===gi||S===Lr?O=n.DEPTH24_STENCIL8:S===On?O=n.DEPTH32F_STENCIL8:S===Uo&&(O=n.DEPTH24_STENCIL8,Ft("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):S===null||S===gi||S===Lr?O=n.DEPTH_COMPONENT24:S===On?O=n.DEPTH_COMPONENT32F:S===Uo&&(O=n.DEPTH_COMPONENT16),O}function y(b,S){return E(b)===!0||b.isFramebufferTexture&&b.minFilter!==Ce&&b.minFilter!==yn?Math.log2(Math.max(S.width,S.height))+1:b.mipmaps.length>0?b.mipmaps.length:b.isCompressedTexture&&Array.isArray(b.image)?S.mipmaps.length:1}function R(b){const S=new WeakRef(b);i.get(b).__ref=S,p.add(S),v.register(b,S,S)}function C(b){const S=i.get(b).__ref;S!==void 0&&(p.delete(S),v.unregister(S))}function I(b){D(b.target)}function L(b){P(b.target)}function D(b){b.removeEventListener("dispose",I),C(b),H(b),b.isVideoTexture&&h.delete(b),b.isHTMLTexture&&u.delete(b)}function P(b){b.removeEventListener("dispose",L),C(b),et(b)}function B(){for(const b of p){const S=b.deref();S!==void 0&&(S.isRenderTarget===!0?P(S):D(S))}p.clear(),u.clear()}function H(b){const S=i.get(b);if(S.__webglInit===void 0)return;const O=b.source,st=f.get(O);if(st){const j=st[S.__cacheKey];j.usedTimes--,j.usedTimes===0&&z(b),Object.keys(st).length===0&&f.delete(O)}i.remove(b)}function z(b){const S=i.get(b);n.deleteTexture(S.__webglTexture);const O=b.source,st=f.get(O);delete st[S.__cacheKey],o.memory.textures--}function et(b){const S=i.get(b);S.__depthDisposeCallback&&S.__depthDisposeCallback();const O=b.depthTexture;if(O&&O.renderTarget===b&&D(O),b.isWebGLCubeRenderTarget)for(let j=0;j<6;j++){if(Array.isArray(S.__webglFramebuffer[j]))for(let ct=0;ct<S.__webglFramebuffer[j].length;ct++)n.deleteFramebuffer(S.__webglFramebuffer[j][ct]);else n.deleteFramebuffer(S.__webglFramebuffer[j]);S.__webglDepthbuffer&&n.deleteRenderbuffer(S.__webglDepthbuffer[j])}else{if(Array.isArray(S.__webglFramebuffer))for(let j=0;j<S.__webglFramebuffer.length;j++)n.deleteFramebuffer(S.__webglFramebuffer[j]);else n.deleteFramebuffer(S.__webglFramebuffer);if(S.__webglDepthbuffer&&n.deleteRenderbuffer(S.__webglDepthbuffer),S.__webglMultisampledFramebuffer&&n.deleteFramebuffer(S.__webglMultisampledFramebuffer),S.__webglColorRenderbuffer)for(let j=0;j<S.__webglColorRenderbuffer.length;j++)S.__webglColorRenderbuffer[j]&&n.deleteRenderbuffer(S.__webglColorRenderbuffer[j]);S.__webglDepthRenderbuffer&&n.deleteRenderbuffer(S.__webglDepthRenderbuffer)}const st=b.textures;for(let j=0,ct=st.length;j<ct;j++){const ut=i.get(st[j]);ut.__webglTexture&&(n.deleteTexture(ut.__webglTexture),o.memory.textures--),i.remove(st[j])}i.remove(b)}let X=0;function q(){X=0}function Z(){return X}function dt(b){X=b}function Mt(){const b=X;return b>=s.maxTextures&&Ft("WebGLTextures: Trying to use "+(b+1)+" texture units while this GPU supports only "+s.maxTextures),X+=1,b}function K(b){const S=[];return S.push(b.wrapS),S.push(b.wrapT),S.push(b.wrapR||0),S.push(b.magFilter),S.push(b.minFilter),S.push(b.anisotropy),S.push(b.internalFormat),S.push(b.format),S.push(b.type),S.push(b.generateMipmaps),S.push(b.mipmapsAutoUpdate),S.push(b.premultiplyAlpha),S.push(b.flipY),S.push(b.unpackAlignment),S.push(b.colorSpace),S.join()}function lt(b,S){const O=i.get(b);if(b.isVideoTexture&&we(b),b.isRenderTargetTexture===!1&&b.isExternalTexture!==!0&&b.version>0&&O.__version!==b.version){const st=b.image;if(st===null)Ft("WebGLRenderer: Texture marked for update but no image data found.");else if(st.complete===!1)Ft("WebGLRenderer: Texture marked for update but image is incomplete");else{Yt(O,b,S);return}}else b.isExternalTexture&&(O.__webglTexture=b.sourceTexture?b.sourceTexture:null);e.bindTexture(n.TEXTURE_2D,O.__webglTexture,n.TEXTURE0+S)}function k(b,S){const O=i.get(b);if(b.isRenderTargetTexture===!1&&b.version>0&&O.__version!==b.version){Yt(O,b,S);return}else b.isExternalTexture&&(O.__webglTexture=b.sourceTexture?b.sourceTexture:null);e.bindTexture(n.TEXTURE_2D_ARRAY,O.__webglTexture,n.TEXTURE0+S)}function nt(b,S){const O=i.get(b);if(b.isRenderTargetTexture===!1&&b.version>0&&O.__version!==b.version){Yt(O,b,S);return}e.bindTexture(n.TEXTURE_3D,O.__webglTexture,n.TEXTURE0+S)}function V(b,S){const O=i.get(b);if(b.version>0&&O.__version!==b.version){Ae(O,b,S);return}e.bindTexture(n.TEXTURE_CUBE_MAP,O.__webglTexture,n.TEXTURE0+S)}const rt={[yu]:n.REPEAT,[Pi]:n.CLAMP_TO_EDGE,[_u]:n.MIRRORED_REPEAT},Ct={[Ce]:n.NEAREST,[$1]:n.NEAREST_MIPMAP_NEAREST,[ma]:n.NEAREST_MIPMAP_LINEAR,[yn]:n.LINEAR,[Qc]:n.LINEAR_MIPMAP_NEAREST,[ss]:n.LINEAR_MIPMAP_LINEAR},ot={[X1]:n.NEVER,[Wx]:n.ALWAYS,[q1]:n.LESS,[Bx]:n.LEQUAL,[Y1]:n.EQUAL,[zx]:n.GEQUAL,[K1]:n.GREATER,[Z1]:n.NOTEQUAL};function Pt(b,S){if(S.type===On&&t.has("OES_texture_float_linear")===!1&&(S.magFilter===yn||S.magFilter===Qc||S.magFilter===ma||S.magFilter===ss||S.minFilter===yn||S.minFilter===Qc||S.minFilter===ma||S.minFilter===ss)&&Ft("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(b,n.TEXTURE_WRAP_S,rt[S.wrapS]),n.texParameteri(b,n.TEXTURE_WRAP_T,rt[S.wrapT]),(b===n.TEXTURE_3D||b===n.TEXTURE_2D_ARRAY)&&n.texParameteri(b,n.TEXTURE_WRAP_R,rt[S.wrapR]),n.texParameteri(b,n.TEXTURE_MAG_FILTER,Ct[S.magFilter]),n.texParameteri(b,n.TEXTURE_MIN_FILTER,Ct[S.minFilter]),S.compareFunction&&(n.texParameteri(b,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(b,n.TEXTURE_COMPARE_FUNC,ot[S.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(S.magFilter===Ce||S.minFilter!==ma&&S.minFilter!==ss||S.type===On&&t.has("OES_texture_float_linear")===!1)return;if(S.anisotropy>1||i.get(S).__currentAnisotropy){const O=t.get("EXT_texture_filter_anisotropic");n.texParameterf(b,O.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(S.anisotropy,s.getMaxAnisotropy())),i.get(S).__currentAnisotropy=S.anisotropy}}}function Wt(b,S){let O=!1;b.__webglInit===void 0&&(b.__webglInit=!0,S.addEventListener("dispose",I),R(S));const st=S.source;let j=f.get(st);j===void 0&&(j={},f.set(st,j));const ct=K(S);if(ct!==b.__cacheKey){j[ct]===void 0&&(j[ct]={texture:n.createTexture(),usedTimes:0},o.memory.textures++,O=!0),j[ct].usedTimes++;const ut=j[b.__cacheKey];ut!==void 0&&(j[b.__cacheKey].usedTimes--,ut.usedTimes===0&&z(S)),b.__cacheKey=ct,b.__webglTexture=j[ct].texture}return O}function _t(b,S,O){return Math.floor(Math.floor(b/O)/S)}function ie(b,S,O,st){const ct=b.updateRanges;if(ct.length===0)e.texSubImage2D(n.TEXTURE_2D,0,0,0,S.width,S.height,O,st,S.data);else{ct.sort((N,it)=>N.start-it.start);let ut=0;for(let N=1;N<ct.length;N++){const it=ct[ut],J=ct[N],gt=it.start+it.count,ht=_t(J.start,S.width,4),ft=_t(it.start,S.width,4);J.start<=gt+1&&ht===ft&&_t(J.start+J.count-1,S.width,4)===ht?it.count=Math.max(it.count,J.start+J.count-it.start):(++ut,ct[ut]=J)}ct.length=ut+1;const Q=e.getParameter(n.UNPACK_ROW_LENGTH),tt=e.getParameter(n.UNPACK_SKIP_PIXELS),mt=e.getParameter(n.UNPACK_SKIP_ROWS);e.pixelStorei(n.UNPACK_ROW_LENGTH,S.width);for(let N=0,it=ct.length;N<it;N++){const J=ct[N],gt=Math.floor(J.start/4),ht=Math.ceil(J.count/4),ft=gt%S.width,Lt=Math.floor(gt/S.width),Vt=ht,at=1;e.pixelStorei(n.UNPACK_SKIP_PIXELS,ft),e.pixelStorei(n.UNPACK_SKIP_ROWS,Lt),e.texSubImage2D(n.TEXTURE_2D,0,ft,Lt,Vt,at,O,st,S.data)}b.clearUpdateRanges(),e.pixelStorei(n.UNPACK_ROW_LENGTH,Q),e.pixelStorei(n.UNPACK_SKIP_PIXELS,tt),e.pixelStorei(n.UNPACK_SKIP_ROWS,mt)}}function Yt(b,S,O){let st=n.TEXTURE_2D;(S.isDataArrayTexture||S.isCompressedArrayTexture)&&(st=n.TEXTURE_2D_ARRAY),S.isData3DTexture&&(st=n.TEXTURE_3D);const j=Wt(b,S),ct=S.source;e.bindTexture(st,b.__webglTexture,n.TEXTURE0+O);const ut=i.get(ct);if(ct.version!==ut.__version||j===!0){if(e.activeTexture(n.TEXTURE0+O),(typeof ImageBitmap<"u"&&S.image instanceof ImageBitmap)===!1){const at=Qt.getPrimaries(Qt.workingColorSpace),Dt=S.colorSpace===es?null:Qt.getPrimaries(S.colorSpace),Gt=S.colorSpace===es||at===Dt?n.NONE:n.BROWSER_DEFAULT_WEBGL;e.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,S.flipY),e.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),e.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Gt)}e.pixelStorei(n.UNPACK_ALIGNMENT,S.unpackAlignment);let tt=_(S.image,!1,s.maxTextureSize);tt=Nt(S,tt);const mt=r.convert(S.format,S.colorSpace),N=r.convert(S.type);let it=M(S.internalFormat,mt,N,S.normalized,S.colorSpace,S.isVideoTexture);Pt(st,S);let J;const gt=S.mipmaps,ht=S.isVideoTexture!==!0,ft=ut.__version===void 0||j===!0,Lt=ct.dataReady,Vt=y(S,tt);if(S.isDepthTexture)it=x(S.format===rs,S.type),ft&&(ht?e.texStorage2D(n.TEXTURE_2D,1,it,tt.width,tt.height):e.texImage2D(n.TEXTURE_2D,0,it,tt.width,tt.height,0,mt,N,null));else if(S.isDataTexture)if(gt.length>0){ht&&ft&&e.texStorage2D(n.TEXTURE_2D,Vt,it,gt[0].width,gt[0].height);for(let at=0,Dt=gt.length;at<Dt;at++)J=gt[at],ht?Lt&&e.texSubImage2D(n.TEXTURE_2D,at,0,0,J.width,J.height,mt,N,J.data):e.texImage2D(n.TEXTURE_2D,at,it,J.width,J.height,0,mt,N,J.data);S.generateMipmaps=!1}else ht?(ft&&e.texStorage2D(n.TEXTURE_2D,Vt,it,tt.width,tt.height),Lt&&ie(S,tt,mt,N)):e.texImage2D(n.TEXTURE_2D,0,it,tt.width,tt.height,0,mt,N,tt.data);else if(S.isCompressedTexture)if(S.isCompressedArrayTexture){ht&&ft&&e.texStorage3D(n.TEXTURE_2D_ARRAY,Vt,it,gt[0].width,gt[0].height,tt.depth);for(let at=0,Dt=gt.length;at<Dt;at++)if(J=gt[at],S.format!==Un)if(mt!==null)if(ht){if(Lt)if(S.layerUpdates.size>0){const Gt=_m(J.width,J.height,S.format,S.type);for(const bt of S.layerUpdates){const he=J.data.subarray(bt*Gt/J.data.BYTES_PER_ELEMENT,(bt+1)*Gt/J.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,at,0,0,bt,J.width,J.height,1,mt,he)}}else e.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,at,0,0,0,J.width,J.height,tt.depth,mt,J.data)}else e.compressedTexImage3D(n.TEXTURE_2D_ARRAY,at,it,J.width,J.height,tt.depth,0,J.data,0,0);else Ft("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ht?Lt&&e.texSubImage3D(n.TEXTURE_2D_ARRAY,at,0,0,0,J.width,J.height,tt.depth,mt,N,J.data):e.texImage3D(n.TEXTURE_2D_ARRAY,at,it,J.width,J.height,tt.depth,0,mt,N,J.data);S.layerUpdates.size>0&&S.clearLayerUpdates()}else{ht&&ft&&e.texStorage2D(n.TEXTURE_2D,Vt,it,gt[0].width,gt[0].height);for(let at=0,Dt=gt.length;at<Dt;at++)J=gt[at],S.format!==Un?mt!==null?ht?Lt&&e.compressedTexSubImage2D(n.TEXTURE_2D,at,0,0,J.width,J.height,mt,J.data):e.compressedTexImage2D(n.TEXTURE_2D,at,it,J.width,J.height,0,J.data):Ft("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ht?Lt&&e.texSubImage2D(n.TEXTURE_2D,at,0,0,J.width,J.height,mt,N,J.data):e.texImage2D(n.TEXTURE_2D,at,it,J.width,J.height,0,mt,N,J.data)}else if(S.isDataArrayTexture)if(ht){if(ft&&e.texStorage3D(n.TEXTURE_2D_ARRAY,Vt,it,tt.width,tt.height,tt.depth),Lt)if(S.layerUpdates.size>0){const at=_m(tt.width,tt.height,S.format,S.type);for(const Dt of S.layerUpdates){const Gt=tt.data.subarray(Dt*at/tt.data.BYTES_PER_ELEMENT,(Dt+1)*at/tt.data.BYTES_PER_ELEMENT);e.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,Dt,tt.width,tt.height,1,mt,N,Gt)}S.clearLayerUpdates()}else e.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,tt.width,tt.height,tt.depth,mt,N,tt.data)}else e.texImage3D(n.TEXTURE_2D_ARRAY,0,it,tt.width,tt.height,tt.depth,0,mt,N,tt.data);else if(S.isData3DTexture)ht?(ft&&e.texStorage3D(n.TEXTURE_3D,Vt,it,tt.width,tt.height,tt.depth),Lt&&e.texSubImage3D(n.TEXTURE_3D,0,0,0,0,tt.width,tt.height,tt.depth,mt,N,tt.data)):e.texImage3D(n.TEXTURE_3D,0,it,tt.width,tt.height,tt.depth,0,mt,N,tt.data);else if(S.isFramebufferTexture){if(ft)if(ht)e.texStorage2D(n.TEXTURE_2D,Vt,it,tt.width,tt.height);else{let at=tt.width,Dt=tt.height;for(let Gt=0;Gt<Vt;Gt++)e.texImage2D(n.TEXTURE_2D,Gt,it,at,Dt,0,mt,N,null),at>>=1,Dt>>=1}}else if(S.isHTMLTexture){if("texElementImage2D"in n){const at=n.canvas;if(at.hasAttribute("layoutsubtree")||at.setAttribute("layoutsubtree","true"),tt.parentNode!==at){at.appendChild(tt),u.add(S),at.onpaint=Dt=>{const Gt=Dt.changedElements;for(const bt of u)Gt.includes(bt.image)&&(bt.needsUpdate=!0)},at.requestPaint();return}if(n.texElementImage2D.length===3)n.texElementImage2D(n.TEXTURE_2D,n.RGBA8,tt);else{const Gt=n.RGBA,bt=n.RGBA,he=n.UNSIGNED_BYTE;n.texElementImage2D(n.TEXTURE_2D,0,Gt,bt,he,tt)}n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE)}}else if(gt.length>0){if(ht&&ft){const at=kt(gt[0]);e.texStorage2D(n.TEXTURE_2D,Vt,it,at.width,at.height)}for(let at=0,Dt=gt.length;at<Dt;at++)J=gt[at],ht?Lt&&e.texSubImage2D(n.TEXTURE_2D,at,0,0,mt,N,J):e.texImage2D(n.TEXTURE_2D,at,it,mt,N,J);S.generateMipmaps=!1}else if(ht){if(ft){const at=kt(tt);e.texStorage2D(n.TEXTURE_2D,Vt,it,at.width,at.height)}Lt&&e.texSubImage2D(n.TEXTURE_2D,0,0,0,mt,N,tt)}else e.texImage2D(n.TEXTURE_2D,0,it,mt,N,tt);E(S)&&S.mipmapsAutoUpdate===!0&&w(st),ut.__version=ct.version,S.onUpdate&&S.onUpdate(S)}b.__version=S.version}function Ae(b,S,O){if(S.image.length!==6)return;const st=Wt(b,S),j=S.source;e.bindTexture(n.TEXTURE_CUBE_MAP,b.__webglTexture,n.TEXTURE0+O);const ct=i.get(j);if(j.version!==ct.__version||st===!0){e.activeTexture(n.TEXTURE0+O);const ut=Qt.getPrimaries(Qt.workingColorSpace),Q=S.colorSpace===es?null:Qt.getPrimaries(S.colorSpace),tt=S.colorSpace===es||ut===Q?n.NONE:n.BROWSER_DEFAULT_WEBGL;e.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,S.flipY),e.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),e.pixelStorei(n.UNPACK_ALIGNMENT,S.unpackAlignment),e.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,tt);const mt=S.isCompressedTexture||S.image[0].isCompressedTexture,N=S.image[0]&&S.image[0].isDataTexture,it=[];for(let bt=0;bt<6;bt++)!mt&&!N?it[bt]=_(S.image[bt],!0,s.maxCubemapSize):it[bt]=N?S.image[bt].image:S.image[bt],it[bt]=Nt(S,it[bt]);const J=it[0],gt=r.convert(S.format,S.colorSpace),ht=r.convert(S.type);let ft=M(S.internalFormat,gt,ht,S.normalized,S.colorSpace);const Lt=S.isVideoTexture!==!0,Vt=ct.__version===void 0||st===!0,at=j.dataReady;let Dt=y(S,J);Pt(n.TEXTURE_CUBE_MAP,S);let Gt;if(S.isDepthTexture){if(ft=x(S.format===rs,S.type),Vt)if(Lt)e.texStorage2D(n.TEXTURE_CUBE_MAP,1,ft,J.width,J.height);else for(let bt=0;bt<6;bt++)e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,0,ft,J.width,J.height,0,gt,ht,null)}else if(mt){Lt&&Vt&&e.texStorage2D(n.TEXTURE_CUBE_MAP,Dt,ft,J.width,J.height);for(let bt=0;bt<6;bt++){Gt=it[bt].mipmaps;for(let he=0;he<Gt.length;he++){const Je=Gt[he];S.format!==Un?gt!==null?Lt?at&&e.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he,0,0,Je.width,Je.height,gt,Je.data):e.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he,ft,Je.width,Je.height,0,Je.data):Ft("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Lt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he,0,0,Je.width,Je.height,gt,ht,Je.data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he,ft,Je.width,Je.height,0,gt,ht,Je.data)}}}else{if(Gt=S.mipmaps,Lt&&Vt){Gt.length>0&&Dt++;const bt=kt(it[0]);e.texStorage2D(n.TEXTURE_CUBE_MAP,Dt,ft,bt.width,bt.height)}for(let bt=0;bt<6;bt++)if(N){Lt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,0,0,0,it[bt].width,it[bt].height,gt,ht,it[bt].data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,0,ft,it[bt].width,it[bt].height,0,gt,ht,it[bt].data);for(let he=0;he<Gt.length;he++){const Wi=Gt[he].image[bt].image;Lt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he+1,0,0,Wi.width,Wi.height,gt,ht,Wi.data):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he+1,ft,Wi.width,Wi.height,0,gt,ht,Wi.data)}}else{Lt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,0,0,0,gt,ht,it[bt]):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,0,ft,gt,ht,it[bt]);for(let he=0;he<Gt.length;he++){const Je=Gt[he];Lt?at&&e.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he+1,0,0,gt,ht,Je.image[bt]):e.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+bt,he+1,ft,gt,ht,Je.image[bt])}}}E(S)&&S.mipmapsAutoUpdate===!0&&w(n.TEXTURE_CUBE_MAP),ct.__version=j.version,S.onUpdate&&S.onUpdate(S)}b.__version=S.version}function ce(b,S,O,st,j,ct){const ut=r.convert(O.format,O.colorSpace),Q=r.convert(O.type),tt=M(O.internalFormat,ut,Q,O.normalized,O.colorSpace),mt=i.get(S),N=i.get(O);if(N.__renderTarget=S,!mt.__hasExternalTextures){const it=Math.max(1,S.width>>ct),J=Math.max(1,S.height>>ct);j===n.TEXTURE_3D||j===n.TEXTURE_2D_ARRAY?e.texImage3D(j,ct,tt,it,J,S.depth,0,ut,Q,null):e.texImage2D(j,ct,tt,it,J,0,ut,Q,null)}e.bindFramebuffer(n.FRAMEBUFFER,b),vt(S)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,st,j,N.__webglTexture,0,pe(S)):(j===n.TEXTURE_2D||j>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&j<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,st,j,N.__webglTexture,ct),e.bindFramebuffer(n.FRAMEBUFFER,null)}function sn(b,S,O){if(n.bindRenderbuffer(n.RENDERBUFFER,b),S.depthBuffer){const st=S.depthTexture,j=st&&st.isDepthTexture?st.type:null,ct=x(S.stencilBuffer,j),ut=S.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;vt(S)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,pe(S),ct,S.width,S.height):O?n.renderbufferStorageMultisample(n.RENDERBUFFER,pe(S),ct,S.width,S.height):n.renderbufferStorage(n.RENDERBUFFER,ct,S.width,S.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,ut,n.RENDERBUFFER,b)}else{const st=S.textures;for(let j=0;j<st.length;j++){const ct=st[j],ut=r.convert(ct.format,ct.colorSpace),Q=r.convert(ct.type),tt=M(ct.internalFormat,ut,Q,ct.normalized,ct.colorSpace);vt(S)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,pe(S),tt,S.width,S.height):O?n.renderbufferStorageMultisample(n.RENDERBUFFER,pe(S),tt,S.width,S.height):n.renderbufferStorage(n.RENDERBUFFER,tt,S.width,S.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function Pe(b,S,O){const st=S.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(n.FRAMEBUFFER,b),!(S.depthTexture&&S.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");const j=i.get(S.depthTexture);j.__renderTarget=S;const ct=st?S.depthTexture.image[0]:S.depthTexture.image;(!j.__webglTexture||ct.width!==S.width||ct.height!==S.height)&&(ct.width=S.width,ct.height=S.height,S.depthTexture.needsUpdate=!0),st?V(S.depthTexture,0):lt(S.depthTexture,0);const ut=j.__webglTexture,Q=pe(S),tt=st?n.TEXTURE_CUBE_MAP_POSITIVE_X+O:n.TEXTURE_2D,mt=S.depthTexture.format===rs?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;if(S.depthTexture.format===cs)vt(S)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,mt,tt,ut,0,Q):n.framebufferTexture2D(n.FRAMEBUFFER,mt,tt,ut,0);else if(S.depthTexture.format===rs)vt(S)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,mt,tt,ut,0,Q):n.framebufferTexture2D(n.FRAMEBUFFER,mt,tt,ut,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Ke(b){const S=i.get(b),O=b.isWebGLCubeRenderTarget===!0;if(S.__boundDepthTexture!==b.depthTexture){const st=b.depthTexture;if(S.__depthDisposeCallback&&S.__depthDisposeCallback(),st){const j=()=>{delete S.__boundDepthTexture,delete S.__depthDisposeCallback,st.removeEventListener("dispose",j)};st.addEventListener("dispose",j),S.__depthDisposeCallback=j}S.__boundDepthTexture=st}if(b.depthTexture&&!S.__autoAllocateDepthBuffer)if(O)for(let st=0;st<6;st++)Pe(S.__webglFramebuffer[st],b,st);else b.texture.mipmaps.length>0?Pe(S.__webglFramebuffer[0],b,0):Pe(S.__webglFramebuffer,b,0);else if(O){S.__webglDepthbuffer=[];for(let st=0;st<6;st++)if(e.bindFramebuffer(n.FRAMEBUFFER,S.__webglFramebuffer[st]),S.__webglDepthbuffer[st]===void 0)S.__webglDepthbuffer[st]=n.createRenderbuffer(),sn(S.__webglDepthbuffer[st],b,!1);else{const j=b.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ct=S.__webglDepthbuffer[st];n.bindRenderbuffer(n.RENDERBUFFER,ct),n.framebufferRenderbuffer(n.FRAMEBUFFER,j,n.RENDERBUFFER,ct)}}else if(b.texture.mipmaps.length>0?e.bindFramebuffer(n.FRAMEBUFFER,S.__webglFramebuffer[0]):e.bindFramebuffer(n.FRAMEBUFFER,S.__webglFramebuffer),S.__webglDepthbuffer===void 0)S.__webglDepthbuffer=n.createRenderbuffer(),sn(S.__webglDepthbuffer,b,!1);else{const j=b.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ct=S.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,ct),n.framebufferRenderbuffer(n.FRAMEBUFFER,j,n.RENDERBUFFER,ct)}e.bindFramebuffer(n.FRAMEBUFFER,null)}function Ze(b,S,O){const st=i.get(b);S!==void 0&&ce(st.__webglFramebuffer,b,b.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),O!==void 0&&Ke(b)}function ze(b){const S=b.texture,O=i.get(b),st=i.get(S);b.addEventListener("dispose",L),R(b);const j=b.textures,ct=b.isWebGLCubeRenderTarget===!0,ut=j.length>1;if(ut||(st.__webglTexture===void 0&&(st.__webglTexture=n.createTexture()),st.__version=S.version,o.memory.textures++),ct){O.__webglFramebuffer=[];for(let Q=0;Q<6;Q++)if(S.mipmaps.length>0){O.__webglFramebuffer[Q]=[];for(let tt=0;tt<S.mipmaps.length;tt++)O.__webglFramebuffer[Q][tt]=n.createFramebuffer()}else O.__webglFramebuffer[Q]=n.createFramebuffer()}else{if(S.mipmaps.length>0){O.__webglFramebuffer=[];for(let Q=0;Q<S.mipmaps.length;Q++)O.__webglFramebuffer[Q]=n.createFramebuffer()}else O.__webglFramebuffer=n.createFramebuffer();if(ut)for(let Q=0,tt=j.length;Q<tt;Q++){const mt=i.get(j[Q]);mt.__webglTexture===void 0&&(mt.__webglTexture=n.createTexture(),o.memory.textures++)}if(b.samples>0&&vt(b)===!1){O.__webglMultisampledFramebuffer=n.createFramebuffer(),O.__webglColorRenderbuffer=[],e.bindFramebuffer(n.FRAMEBUFFER,O.__webglMultisampledFramebuffer);for(let Q=0;Q<j.length;Q++){const tt=j[Q];O.__webglColorRenderbuffer[Q]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,O.__webglColorRenderbuffer[Q]);const mt=r.convert(tt.format,tt.colorSpace),N=r.convert(tt.type),it=M(tt.internalFormat,mt,N,tt.normalized,tt.colorSpace,b.isXRRenderTarget===!0),J=pe(b);n.renderbufferStorageMultisample(n.RENDERBUFFER,J,it,b.width,b.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+Q,n.RENDERBUFFER,O.__webglColorRenderbuffer[Q])}n.bindRenderbuffer(n.RENDERBUFFER,null),b.depthBuffer&&(O.__webglDepthRenderbuffer=n.createRenderbuffer(),sn(O.__webglDepthRenderbuffer,b,!0)),e.bindFramebuffer(n.FRAMEBUFFER,null)}}if(ct){e.bindTexture(n.TEXTURE_CUBE_MAP,st.__webglTexture),Pt(n.TEXTURE_CUBE_MAP,S);for(let Q=0;Q<6;Q++)if(S.mipmaps.length>0)for(let tt=0;tt<S.mipmaps.length;tt++)ce(O.__webglFramebuffer[Q][tt],b,S,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+Q,tt);else ce(O.__webglFramebuffer[Q],b,S,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+Q,0);E(S)?w(n.TEXTURE_CUBE_MAP):S.mipmaps.length>0&&n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAX_LEVEL,S.mipmaps.length-1),e.unbindTexture()}else if(ut){for(let Q=0,tt=j.length;Q<tt;Q++){const mt=j[Q],N=i.get(mt);let it=n.TEXTURE_2D;(b.isWebGL3DRenderTarget||b.isWebGLArrayRenderTarget)&&(it=b.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),e.bindTexture(it,N.__webglTexture),Pt(it,mt),ce(O.__webglFramebuffer,b,mt,n.COLOR_ATTACHMENT0+Q,it,0),E(mt)&&w(it)}e.unbindTexture()}else{let Q=n.TEXTURE_2D;if((b.isWebGL3DRenderTarget||b.isWebGLArrayRenderTarget)&&(Q=b.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),e.bindTexture(Q,st.__webglTexture),Pt(Q,S),S.mipmaps.length>0)for(let tt=0;tt<S.mipmaps.length;tt++)ce(O.__webglFramebuffer[tt],b,S,n.COLOR_ATTACHMENT0,Q,tt);else ce(O.__webglFramebuffer,b,S,n.COLOR_ATTACHMENT0,Q,0);E(S)?w(Q):S.mipmaps.length>0&&n.texParameteri(Q,n.TEXTURE_MAX_LEVEL,S.mipmaps.length-1),e.unbindTexture()}b.depthBuffer&&Ke(b)}function U(b){const S=b.textures;for(let O=0,st=S.length;O<st;O++){const j=S[O];if(E(j)&&j.mipmapsAutoUpdate===!0){const ct=T(b),ut=i.get(j).__webglTexture;e.bindTexture(ct,ut),w(ct),e.unbindTexture()}}}const rn=[];function xe(b){if(b.samples>0){if(vt(b)===!1){const S=b.textures,O=b.width,st=b.height;let j=n.COLOR_BUFFER_BIT;const ct=b.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ut=i.get(b),Q=S.length>1;if(Q)for(let mt=0;mt<S.length;mt++)e.bindFramebuffer(n.FRAMEBUFFER,ut.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+mt,n.RENDERBUFFER,null),e.bindFramebuffer(n.FRAMEBUFFER,ut.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+mt,n.TEXTURE_2D,null,0);e.bindFramebuffer(n.READ_FRAMEBUFFER,ut.__webglMultisampledFramebuffer),b.texture.mipmaps.length>0?e.bindFramebuffer(n.DRAW_FRAMEBUFFER,ut.__webglFramebuffer[0]):e.bindFramebuffer(n.DRAW_FRAMEBUFFER,ut.__webglFramebuffer);for(let mt=0;mt<S.length;mt++){if(b.resolveDepthBuffer&&(b.depthBuffer&&(j|=n.DEPTH_BUFFER_BIT),b.stencilBuffer&&b.resolveStencilBuffer&&(j|=n.STENCIL_BUFFER_BIT)),Q){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,ut.__webglColorRenderbuffer[mt]);const N=i.get(S[mt]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,N,0)}n.blitFramebuffer(0,0,O,st,0,0,O,st,j,n.NEAREST),l===!0&&(rn.length=0,rn.push(n.COLOR_ATTACHMENT0+mt),b.depthBuffer&&b.storeMultisampledDepthBuffer===!1&&rn.push(ct),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,rn))}if(e.bindFramebuffer(n.READ_FRAMEBUFFER,null),e.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),Q)for(let mt=0;mt<S.length;mt++){e.bindFramebuffer(n.FRAMEBUFFER,ut.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+mt,n.RENDERBUFFER,ut.__webglColorRenderbuffer[mt]);const N=i.get(S[mt]).__webglTexture;e.bindFramebuffer(n.FRAMEBUFFER,ut.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+mt,n.TEXTURE_2D,N,0)}e.bindFramebuffer(n.DRAW_FRAMEBUFFER,ut.__webglMultisampledFramebuffer)}else if(b.depthBuffer&&b.storeMultisampledDepthBuffer===!1&&l){const S=b.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[S])}}}function pe(b){return Math.min(s.maxSamples,b.samples)}function vt(b){const S=i.get(b);return b.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&S.__useRenderToTexture!==!1}function we(b){const S=o.render.frame;h.get(b)!==S&&(h.set(b,S),b.update())}function Nt(b,S){const O=b.colorSpace,st=b.format,j=b.type;return b.isCompressedTexture===!0||b.isVideoTexture===!0||O!==Bo&&O!==es&&(Qt.getTransfer(O)===de?(st!==Un||j!==Cn)&&Ft("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):ae("WebGLTextures: Unsupported texture color space:",O)),S}function kt(b){return typeof HTMLImageElement<"u"&&b instanceof HTMLImageElement?(c.width=b.naturalWidth||b.width,c.height=b.naturalHeight||b.height):typeof VideoFrame<"u"&&b instanceof VideoFrame?(c.width=b.displayWidth,c.height=b.displayHeight):(c.width=b.width,c.height=b.height),c}this.allocateTextureUnit=Mt,this.resetTextureUnits=q,this.getTextureUnits=Z,this.setTextureUnits=dt,this.setTexture2D=lt,this.setTexture2DArray=k,this.setTexture3D=nt,this.setTextureCube=V,this.rebindTextures=Ze,this.setupRenderTarget=ze,this.updateRenderTargetMipmap=U,this.updateMultisampleRenderTarget=xe,this.setupDepthRenderbuffer=Ke,this.setupFrameBufferTexture=ce,this.useMultisampledRTT=vt,this.dispose=B}function NR(n,t){function e(i,s=es){let r;const o=Qt.getTransfer(s);if(i===Cn)return n.UNSIGNED_BYTE;if(i===Ud)return n.UNSIGNED_SHORT_4_4_4_4;if(i===Bd)return n.UNSIGNED_SHORT_5_5_5_1;if(i===kx)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===Fx)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===Dx)return n.BYTE;if(i===Nx)return n.SHORT;if(i===Uo)return n.UNSIGNED_SHORT;if(i===Od)return n.INT;if(i===gi)return n.UNSIGNED_INT;if(i===On)return n.FLOAT;if(i===xi)return n.HALF_FLOAT;if(i===Ox)return n.ALPHA;if(i===Ux)return n.RGB;if(i===Un)return n.RGBA;if(i===cs)return n.DEPTH_COMPONENT;if(i===rs)return n.DEPTH_STENCIL;if(i===zd)return n.RED;if(i===Wd)return n.RED_INTEGER;if(i===zs)return n.RG;if(i===$d)return n.RG_INTEGER;if(i===Gd)return n.RGBA_INTEGER;if(i===al||i===ll||i===cl||i===hl)if(o===de)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===al)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===ll)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===cl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===hl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===al)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===ll)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===cl)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===hl)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===bu||i===Su||i===wu||i===Mu)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===bu)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Su)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===wu)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Mu)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Eu||i===Au||i===Tu||i===Cu||i===Ru||i===Rl||i===Iu)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Eu||i===Au)return o===de?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Tu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Cu)return r.COMPRESSED_R11_EAC;if(i===Ru)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Rl)return r.COMPRESSED_RG11_EAC;if(i===Iu)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Lu||i===Pu||i===Du||i===Nu||i===ku||i===Fu||i===Ou||i===Uu||i===Bu||i===zu||i===Wu||i===$u||i===Gu||i===Hu)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Lu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Pu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Du)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Nu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===ku)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Fu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Ou)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Uu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Bu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===zu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Wu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===$u)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Gu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Hu)return o===de?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Vu||i===Xu||i===qu)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===Vu)return o===de?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Xu)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===qu)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Yu||i===Ku||i===Il||i===Zu)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===Yu)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Ku)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Il)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===Zu)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===Lr?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:e}}const kR=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,FR=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class OR{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){const i=new tv(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){const e=t.cameras[0].viewport,i=new nn({vertexShader:kR,fragmentShader:FR,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new Xe(new Zo(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class UR extends $s{constructor(t,e){super();const i=this;let s=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,p=null;const v=typeof XRWebGLBinding<"u",m=new OR,g={},_=e.getContextAttributes();let E=null,w=null;const T=[],M=[],x=new $t;let y=null,R=null;const C=new Vn;C.viewport=new be;const I=new Vn;I.viewport=new be;const L=[C,I],D=new ZE;let P=null,B=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(K){let lt=T[K];return lt===void 0&&(lt=new oh,T[K]=lt),lt.getTargetRaySpace()},this.getControllerGrip=function(K){let lt=T[K];return lt===void 0&&(lt=new oh,T[K]=lt),lt.getGripSpace()},this.getHand=function(K){let lt=T[K];return lt===void 0&&(lt=new oh,T[K]=lt),lt.getHandSpace()};function H(K){const lt=M.indexOf(K.inputSource);if(lt===-1)return;const k=T[lt];k!==void 0&&(k.update(K.inputSource,K.frame,c||o),k.dispatchEvent({type:K.type,data:K.inputSource}))}function z(){s.removeEventListener("select",H),s.removeEventListener("selectstart",H),s.removeEventListener("selectend",H),s.removeEventListener("squeeze",H),s.removeEventListener("squeezestart",H),s.removeEventListener("squeezeend",H),s.removeEventListener("end",z),s.removeEventListener("inputsourceschange",et);for(let K=0;K<T.length;K++){const lt=M[K];lt!==null&&(M[K]=null,T[K].disconnect(lt))}P=null,B=null,m.reset();for(const K in g)delete g[K];if(t.setRenderTarget(E),f=null,d=null,u=null,s=null,w=null,Mt.stop(),i.isPresenting=!1,t.setPixelRatio(y),t.setSize(x.width,x.height,!1),R!==null){const K=R.camera;K.fov=R.fov,K.zoom=R.zoom,K.updateProjectionMatrix(),R=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(K){r=K,i.isPresenting===!0&&Ft("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(K){a=K,i.isPresenting===!0&&Ft("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(K){c=K},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&v&&(u=new XRWebGLBinding(s,e)),u},this.getFrame=function(){return p},this.getSession=function(){return s},this.setSession=async function(K){if(s=K,s!==null){if(E=t.getRenderTarget(),s.addEventListener("select",H),s.addEventListener("selectstart",H),s.addEventListener("selectend",H),s.addEventListener("squeeze",H),s.addEventListener("squeezestart",H),s.addEventListener("squeezeend",H),s.addEventListener("end",z),s.addEventListener("inputsourceschange",et),_.xrCompatible!==!0&&await e.makeXRCompatible(),y=t.getPixelRatio(),t.getSize(x),v&&"createProjectionLayer"in XRWebGLBinding.prototype){let k=null,nt=null,V=null;_.depth&&(V=_.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,k=_.stencil?rs:cs,nt=_.stencil?Lr:gi);const rt={colorFormat:e.RGBA8,depthFormat:V,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(rt),s.updateRenderState({layers:[d]}),t.setPixelRatio(1),t.setSize(d.textureWidth,d.textureHeight,!1),w=new ni(d.textureWidth,d.textureHeight,{format:Un,type:Cn,depthTexture:new Pr(d.textureWidth,d.textureHeight,nt,void 0,void 0,void 0,void 0,void 0,void 0,k),stencilBuffer:_.stencil,colorSpace:t.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{const k={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,e,k),s.updateRenderState({baseLayer:f}),t.setPixelRatio(1),t.setSize(f.framebufferWidth,f.framebufferHeight,!1),w=new ni(f.framebufferWidth,f.framebufferHeight,{format:Un,type:Cn,colorSpace:t.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}w.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await s.requestReferenceSpace(a),Mt.setContext(s),Mt.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function et(K){for(let lt=0;lt<K.removed.length;lt++){const k=K.removed[lt],nt=M.indexOf(k);nt>=0&&(M[nt]=null,T[nt].disconnect(k))}for(let lt=0;lt<K.added.length;lt++){const k=K.added[lt];let nt=M.indexOf(k);if(nt===-1){for(let rt=0;rt<T.length;rt++)if(rt>=M.length){M.push(k),nt=rt;break}else if(M[rt]===null){M[rt]=k,nt=rt;break}if(nt===-1)break}const V=T[nt];V&&V.connect(k)}}function X(K,lt){lt===null?K.matrixWorld.copy(K.matrix):K.matrixWorld.multiplyMatrices(lt.matrixWorld,K.matrix),K.matrixWorldInverse.copy(K.matrixWorld).invert()}this.updateCamera=function(K){if(s===null)return;let lt=K.near,k=K.far;m.texture!==null&&(m.depthNear>0&&(lt=m.depthNear),m.depthFar>0&&(k=m.depthFar)),D.near=I.near=C.near=lt,D.far=I.far=C.far=k,(P!==D.near||B!==D.far)&&(s.updateRenderState({depthNear:D.near,depthFar:D.far}),P=D.near,B=D.far),D.layers.mask=K.layers.mask|6,C.layers.mask=D.layers.mask&-5,I.layers.mask=D.layers.mask&-3;const nt=K.parent,V=D.cameras;X(D,nt);for(let rt=0;rt<V.length;rt++)X(V[rt],nt);D.projectionMatrix.copy(C.projectionMatrix),D.projectionMatrixInverse.copy(C.projectionMatrixInverse),R===null&&K.isPerspectiveCamera&&(R={camera:K,fov:K.fov,zoom:K.zoom}),q(K,D,nt)};function q(K,lt,k){k===null?K.matrix.copy(lt.matrixWorld):(K.matrix.copy(k.matrixWorld),K.matrix.invert(),K.matrix.multiply(lt.matrixWorld)),K.matrix.decompose(K.position,K.quaternion,K.scale),K.updateMatrixWorld(!0),K.projectionMatrix.copy(lt.projectionMatrix),K.projectionMatrixInverse.copy(lt.projectionMatrixInverse),K.isPerspectiveCamera&&(K.fov=zo*2*Math.atan(1/K.projectionMatrix.elements[5]),K.zoom=1)}this.getCamera=function(){return D},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(K){l=K,d!==null&&(d.fixedFoveation=K),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=K)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(D)},this.getCameraTexture=function(K){return g[K]};let Z=null;function dt(K,lt){if(h=lt.getViewerPose(c||o),p=lt,h!==null){const k=h.views;f!==null&&(t.setRenderTargetFramebuffer(w,f.framebuffer),t.setRenderTarget(w));let nt=!1;k.length!==D.cameras.length&&(D.cameras.length=0,nt=!0);for(let ot=0;ot<k.length;ot++){const Pt=k[ot];let Wt=null;if(f!==null)Wt=f.getViewport(Pt);else{const ie=u.getViewSubImage(d,Pt);Wt=ie.viewport,ot===0&&(t.setRenderTargetTextures(w,ie.colorTexture,ie.depthStencilTexture),t.setRenderTarget(w))}let _t=L[ot];_t===void 0&&(_t=new Vn,_t.layers.enable(ot),_t.viewport=new be,L[ot]=_t),_t.matrix.fromArray(Pt.transform.matrix),_t.matrix.decompose(_t.position,_t.quaternion,_t.scale),_t.projectionMatrix.fromArray(Pt.projectionMatrix),_t.projectionMatrixInverse.copy(_t.projectionMatrix).invert(),_t.viewport.set(Wt.x,Wt.y,Wt.width,Wt.height),ot===0&&(D.matrix.copy(_t.matrix),D.matrix.decompose(D.position,D.quaternion,D.scale)),nt===!0&&D.cameras.push(_t)}const V=s.enabledFeatures;if(V&&V.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&v){u=i.getBinding();const ot=u.getDepthInformation(k[0]);ot&&ot.isValid&&ot.texture&&m.init(ot,s.renderState)}if(V&&V.includes("camera-access")&&v){t.state.unbindTexture(),u=i.getBinding();for(let ot=0;ot<k.length;ot++){const Pt=k[ot].camera;if(Pt){let Wt=g[Pt];Wt||(Wt=new tv,g[Pt]=Wt);const _t=u.getCameraImage(Pt);Wt.sourceTexture=_t}}}}for(let k=0;k<T.length;k++){const nt=M[k],V=T[k];nt!==null&&V!==void 0&&V.update(nt,lt,c||o)}Z&&Z(K,lt),lt.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:lt}),p=null}const Mt=new sv;Mt.setAnimationLoop(dt),this.setAnimationLoop=function(K){Z=K},this.dispose=function(){}}}const BR=new qt,pv=new zt;pv.set(-1,0,0,0,1,0,0,0,1);function zR(n,t){function e(m,g){m.matrixAutoUpdate===!0&&m.updateMatrix(),g.value.copy(m.matrix)}function i(m,g){g.color.getRGB(m.fogColor.value,ev(n)),g.isFog?(m.fogNear.value=g.near,m.fogFar.value=g.far):g.isFogExp2&&(m.fogDensity.value=g.density)}function s(m,g,_,E,w){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(m,g):g.isMeshLambertMaterial?(r(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(m,g),u(m,g)):g.isMeshPhongMaterial?(r(m,g),h(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(m,g),d(m,g),g.isMeshPhysicalMaterial&&f(m,g,w)):g.isMeshMatcapMaterial?(r(m,g),p(m,g)):g.isMeshDepthMaterial?r(m,g):g.isMeshDistanceMaterial?(r(m,g),v(m,g)):g.isMeshNormalMaterial?r(m,g):g.isLineBasicMaterial?(o(m,g),g.isLineDashedMaterial&&a(m,g)):g.isPointsMaterial?l(m,g,_,E):g.isSpriteMaterial?c(m,g):g.isShadowMaterial?(m.color.value.copy(g.color),m.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(m,g){m.opacity.value=g.opacity,g.color&&m.diffuse.value.copy(g.color),g.emissive&&m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(m.map.value=g.map,e(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.bumpMap&&(m.bumpMap.value=g.bumpMap,e(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===Ve&&(m.bumpScale.value*=-1)),g.normalMap&&(m.normalMap.value=g.normalMap,e(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===Ve&&m.normalScale.value.negate()),g.displacementMap&&(m.displacementMap.value=g.displacementMap,e(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias),g.emissiveMap&&(m.emissiveMap.value=g.emissiveMap,e(g.emissiveMap,m.emissiveMapTransform)),g.specularMap&&(m.specularMap.value=g.specularMap,e(g.specularMap,m.specularMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest);const _=t.get(g),E=_.envMap,w=_.envMapRotation;E&&(m.envMap.value=E,m.envMapRotation.value.setFromMatrix4(BR.makeRotationFromEuler(w)).transpose(),E.isCubeTexture&&E.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(pv),m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio),g.lightMap&&(m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,e(g.lightMap,m.lightMapTransform)),g.aoMap&&(m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,e(g.aoMap,m.aoMapTransform))}function o(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map&&(m.map.value=g.map,e(g.map,m.mapTransform))}function a(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,_,E){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*_,m.scale.value=E*.5,g.map&&(m.map.value=g.map,e(g.map,m.uvTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function c(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map&&(m.map.value=g.map,e(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function h(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,1e-4)}function u(m,g){g.gradientMap&&(m.gradientMap.value=g.gradientMap)}function d(m,g){m.metalness.value=g.metalness,g.metalnessMap&&(m.metalnessMap.value=g.metalnessMap,e(g.metalnessMap,m.metalnessMapTransform)),m.roughness.value=g.roughness,g.roughnessMap&&(m.roughnessMap.value=g.roughnessMap,e(g.roughnessMap,m.roughnessMapTransform)),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)}function f(m,g,_){m.ior.value=g.ior,g.diffuseRoughness>0&&(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,e(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),g.sheen>0&&(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(m.sheenColorMap.value=g.sheenColorMap,e(g.sheenColorMap,m.sheenColorMapTransform)),g.sheenRoughnessMap&&(m.sheenRoughnessMap.value=g.sheenRoughnessMap,e(g.sheenRoughnessMap,m.sheenRoughnessMapTransform))),g.clearcoat>0&&(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(m.clearcoatMap.value=g.clearcoatMap,e(g.clearcoatMap,m.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,e(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(m.clearcoatNormalMap.value=g.clearcoatNormalMap,e(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===Ve&&m.clearcoatNormalScale.value.negate())),g.dispersion>0&&(m.dispersion.value=g.dispersion),g.retroreflectivity>0&&(m.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(m.iridescenceMap.value=g.iridescenceMap,e(g.iridescenceMap,m.iridescenceMapTransform)),g.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,e(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),g.transmission>0&&(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=_.texture,m.transmissionSamplerSize.value.set(_.width,_.height),g.transmissionMap&&(m.transmissionMap.value=g.transmissionMap,e(g.transmissionMap,m.transmissionMapTransform)),m.thickness.value=g.thickness,g.thicknessMap&&(m.thicknessMap.value=g.thicknessMap,e(g.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(m.anisotropyMap.value=g.anisotropyMap,e(g.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap&&(m.specularColorMap.value=g.specularColorMap,e(g.specularColorMap,m.specularColorMapTransform)),g.specularIntensityMap&&(m.specularIntensityMap.value=g.specularIntensityMap,e(g.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,g){g.matcap&&(m.matcap.value=g.matcap)}function v(m,g){const _=t.get(g).light;m.referencePosition.value.setFromMatrixPosition(_.matrixWorld),m.nearDistance.value=_.shadow.camera.near,m.farDistance.value=_.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function WR(n,t,e,i){let s={},r={};function o(_,E){const w=E.program;i.uniformBlockBinding(_,w,s[_.id])}function a(_,E){let w=s[_.id];w===void 0&&(p(_),w=l(_),s[_.id]=w,_.addEventListener("dispose",m));const T=E.program;i.updateUBOMapping(_,T);const M=t.render.frame;r[_.id]!==M&&(c(_),r[_.id]=M)}function l(_){const E=n.createBuffer(),w=_.__size,T=_.usage;return n.bindBuffer(n.UNIFORM_BUFFER,E),n.bufferData(n.UNIFORM_BUFFER,w,T),n.bindBuffer(n.UNIFORM_BUFFER,null),E}function c(_){const E=s[_.id],w=_.uniforms,T=_.__cache;n.bindBuffer(n.UNIFORM_BUFFER,E);for(let M=0,x=w.length;M<x;M++){const y=w[M];if(Array.isArray(y))for(let R=0,C=y.length;R<C;R++)h(y[R],M,R,T);else h(y,M,0,T)}n.bindBuffer(n.UNIFORM_BUFFER,null)}function h(_,E,w,T){if(d(_,E,w,T)===!0){const M=_.__offset,x=_.value;if(Array.isArray(x)){let y=0;for(let R=0;R<x.length;R++){const C=x[R],I=v(C,!0);u(C,_.__data,y),y+=I.storage/Float32Array.BYTES_PER_ELEMENT}}else u(x,_.__data,0);n.bufferSubData(n.UNIFORM_BUFFER,M,_.__data)}}function u(_,E,w){typeof _=="number"||typeof _=="boolean"?E[w]=_:_.isMatrix3?(E[w]=_.elements[0],E[w+1]=_.elements[1],E[w+2]=_.elements[2],E[w+3]=0,E[w+4]=_.elements[3],E[w+5]=_.elements[4],E[w+6]=_.elements[5],E[w+7]=0,E[w+8]=_.elements[6],E[w+9]=_.elements[7],E[w+10]=_.elements[8],E[w+11]=0):ArrayBuffer.isView(_)?E.set(_.subarray(0,E.length-w),w):_.toArray(E,w)}function d(_,E,w,T){const M=_.value,x=E+"_"+w;if(Array.isArray(M)){T[x]===void 0&&(T[x]=[]);const y=T[x];let R=!1;for(let C=0;C<M.length;C++)f(M[C],y,C)===!0&&(R=!0);return R}return f(M,T,x)}function f(_,E,w){if(E[w]===void 0)return typeof _=="number"||typeof _=="boolean"?E[w]=_:ArrayBuffer.isView(_)?E[w]=_.slice():E[w]=_.clone(),!0;{const T=E[w];if(typeof _=="number"||typeof _=="boolean"){if(T!==_)return E[w]=_,!0}else{if(ArrayBuffer.isView(_))return!0;if(T.equals(_)===!1)return T.copy(_),!0}}return!1}function p(_){const E=_.uniforms;let w=0;const T=16;for(let x=0,y=E.length;x<y;x++){const R=Array.isArray(E[x])?E[x]:[E[x]];for(let C=0,I=R.length;C<I;C++){const L=R[C],D=Array.isArray(L.value)?L.value:[L.value],P=Array.isArray(E[x])||Array.isArray(L.value);let B=w;for(let z=0,et=D.length;z<et;z++){const X=D[z],q=v(X,P),Z=w%T,dt=Z%q.boundary,Mt=Z+dt;w+=dt,Mt!==0&&T-Mt<q.storage&&(w+=T-Mt),z===0&&(B=w),w+=q.storage}const H=L.type==="int"?Int32Array:L.type==="uint"?Uint32Array:Float32Array;L.__data=new H((w-B)/Float32Array.BYTES_PER_ELEMENT),L.__offset=B}}const M=w%T;return M>0&&(w+=T-M),_.__size=w,_.__cache={},this}function v(_,E){const w={boundary:0,storage:0};return typeof _=="number"||typeof _=="boolean"?(w.boundary=4,w.storage=4):_.isVector2?(w.boundary=8,w.storage=8):_.isVector3||_.isColor?(w.boundary=16,w.storage=12):_.isVector4?(w.boundary=16,w.storage=16):_.isMatrix3?(w.boundary=16,w.storage=48):_.isMatrix4?(w.boundary=16,w.storage=64):_.isTexture?Ft("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(_)?(w.boundary=16,w.storage=_.byteLength):Ft("WebGLRenderer: Unsupported uniform value type.",_),E===!0&&(w.boundary=16,w.storage=Math.ceil(w.storage/16)*16),w}function m(_){const E=_.target;E.removeEventListener("dispose",m),n.deleteBuffer(s[E.id]),delete s[E.id],delete r[E.id]}function g(){for(const _ in s)n.deleteBuffer(s[_]);s={},r={}}return{bind:o,update:a,dispose:g}}const $R=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]);let oi=null;function GR(){return oi===null&&(oi=new tc($R,16,16,zs,xi),oi.name="DFG_LUT",oi.minFilter=yn,oi.magFilter=yn,oi.wrapS=Pi,oi.wrapT=Pi,oi.generateMipmaps=!1,oi.needsUpdate=!0),oi}class HR{constructor(t={}){const{canvas:e=tE(),context:i=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=Cn}=t;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=o;const v=f,m=new Set([Gd,$d,Wd]),g=new Set([Cn,gi,Uo,Lr,Ud,Bd]),_=new Uint32Array(4),E=new Int32Array(4),w={textures:[],min:[],max:[],resolution:[]};let T=null,M=null;const x=[],y=[];let R=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=ki,this.toneMappingExposure=1,this.transmissionResolutionScale=1;const C=this;let I=!1,L=null,D=null,P=null,B=null;this._outputColorSpace=Fn;let H=0,z=0,et=null,X=-1,q=null;const Z=new be,dt=new be;let Mt=null;const K=new re(0);let lt=0,k=e.width,nt=e.height,V=1,rt=null,Ct=null;const ot=new be(0,0,k,nt),Pt=new be(0,0,k,nt);let Wt=!1;const _t=new Nl,ie=new qd;let Yt=!1,Ae=!1;const ce=new qt,sn=new W,Pe=new be,Ke={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let Ze=!1;function ze(){return et===null?V:1}let U=i;function rn(A,F){return e.getContext(A,F)}let xe,pe,vt,we,Nt,kt,b,S,O,st,j,ct,ut,Q,tt,mt,N,it,J,gt,ht,ft,Lt;try{const A={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${Fd}`),e.addEventListener("webglcontextlost",Dt,!1),e.addEventListener("webglcontextrestored",Gt,!1),e.addEventListener("webglcontextcreationerror",bt,!1),U===null){const F="webgl2";if(U=rn(F,A),U===null)throw rn(F)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Vt()}catch(A){throw e.removeEventListener("webglcontextlost",Dt,!1),e.removeEventListener("webglcontextrestored",Gt,!1),e.removeEventListener("webglcontextcreationerror",bt,!1),ae("WebGLRenderer: "+A.message),A}function Vt(){xe=new qC(U),xe.init(),ht=new NR(U,xe),pe=new FC(U,xe,t,ht),vt=new PR(U,xe),pe.reversedDepthBuffer&&d&&vt.buffers.depth.setReversed(!0),D=U.createFramebuffer(),P=U.createFramebuffer(),B=U.createFramebuffer(),we=new ZC(U),Nt=new vR,kt=new DR(U,xe,vt,Nt,pe,ht,we),b=new XC(C),S=new jE(U),ft=new NC(U,S),O=new YC(U,S,we,ft),st=new jC(U,O,S,ft,we),it=new JC(U,pe,kt),tt=new OC(Nt),j=new xR(C,b,xe,pe,ft,tt),ct=new zR(C,Nt),ut=new _R,Q=new AR(xe),N=new DC(C,b,vt,st,p,l),mt=new LR(C,st,pe),Lt=new WR(U,we,pe,vt),J=new kC(U,xe,we),gt=new KC(U,xe,we),we.programs=j.programs,C.capabilities=pe,C.extensions=xe,C.properties=Nt,C.renderLists=ut,C.shadowMap=mt,C.state=vt,C.info=we}v!==Cn&&(R=new t2(v,e.width,e.height,a,s,r));const at=new UR(C,U);this.xr=at,this.getContext=function(){return U},this.getContextAttributes=function(){return U.getContextAttributes()},this.forceContextLoss=function(){const A=xe.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){const A=xe.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return V},this.setPixelRatio=function(A){A!==void 0&&(V=A,this.setSize(k,nt,!1))},this.getSize=function(A){return A.set(k,nt)},this.setSize=function(A,F,Y=!0){if(at.isPresenting){Ft("WebGLRenderer: Can't change size while VR device is presenting.");return}k=A,nt=F,e.width=Math.floor(A*V),e.height=Math.floor(F*V),Y===!0&&(e.style.width=A+"px",e.style.height=F+"px"),R!==null&&R.setSize(e.width,e.height),this.setViewport(0,0,A,F)},this.getDrawingBufferSize=function(A){return A.set(k*V,nt*V).floor()},this.setDrawingBufferSize=function(A,F,Y){k=A,nt=F,V=Y,e.width=Math.floor(A*Y),e.height=Math.floor(F*Y),this.setViewport(0,0,A,F)},this.setEffects=function(A){if(v===Cn){ae("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(A){for(let F=0;F<A.length;F++)if(A[F].isOutputPass===!0){Ft("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}R.setEffects(A||[])},this.getCurrentViewport=function(A){return A.copy(Z)},this.getViewport=function(A){return A.copy(ot)},this.setViewport=function(A,F,Y,$){A.isVector4?ot.set(A.x,A.y,A.z,A.w):ot.set(A,F,Y,$),vt.viewport(Z.copy(ot).multiplyScalar(ze()).round())},this.getScissor=function(A){return A.copy(Pt)},this.setScissor=function(A,F,Y,$){A.isVector4?Pt.set(A.x,A.y,A.z,A.w):Pt.set(A,F,Y,$),vt.scissor(dt.copy(Pt).multiplyScalar(ze()).round())},this.getScissorTest=function(){return Wt},this.setScissorTest=function(A){vt.setScissorTest(Wt=A)},this.setOpaqueSort=function(A){rt=A},this.setTransparentSort=function(A){Ct=A},this.getClearColor=function(A){return A.copy(N.getClearColor())},this.setClearColor=function(){N.setClearColor(...arguments)},this.getClearAlpha=function(){return N.getClearAlpha()},this.setClearAlpha=function(){N.setClearAlpha(...arguments)},this.clear=function(A=!0,F=!0,Y=!0){let $=0;if(A){let G=!1;if(et!==null){const yt=et.texture.format;G=m.has(yt)}if(G){const yt=et.texture.type,Et=g.has(yt),xt=N.getClearColor(),wt=N.getClearAlpha(),Rt=xt.r,Bt=xt.g,Zt=xt.b;Et?(_[0]=Rt,_[1]=Bt,_[2]=Zt,_[3]=wt,U.clearBufferuiv(U.COLOR,0,_)):(E[0]=Rt,E[1]=Bt,E[2]=Zt,E[3]=wt,U.clearBufferiv(U.COLOR,0,E))}else $|=U.COLOR_BUFFER_BIT}F&&($|=U.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Y&&($|=U.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),$!==0&&U.clear($)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),L=A},this.dispose=function(){e.removeEventListener("webglcontextlost",Dt,!1),e.removeEventListener("webglcontextrestored",Gt,!1),e.removeEventListener("webglcontextcreationerror",bt,!1),N.dispose(),ut.dispose(),Q.dispose(),kt.dispose(),Nt.dispose(),b.dispose(),st.dispose(),O.dispose(),ft.dispose(),Lt.dispose(),j.dispose(),at.dispose(),at.removeEventListener("sessionstart",of),at.removeEventListener("sessionend",af),fs.stop()};function Dt(A){A.preventDefault(),Zp("WebGLRenderer: Context Lost."),I=!0}function Gt(){Zp("WebGLRenderer: Context Restored."),I=!1;const A=we.autoReset,F=mt.enabled,Y=mt.autoUpdate,$=mt.needsUpdate,G=mt.type;Vt(),we.autoReset=A,mt.enabled=F,mt.autoUpdate=Y,mt.needsUpdate=$,mt.type=G}function bt(A){ae("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function he(A){const F=A.target;F.removeEventListener("dispose",he),Je(F)}function Je(A){Wi(A),Nt.remove(A)}function Wi(A){const F=Nt.get(A).programs;F!==void 0&&(F.forEach(function(Y){j.releaseProgram(Y)}),A.isShaderMaterial&&j.releaseShaderCache(A))}this.renderBufferDirect=function(A,F,Y,$,G,yt){F===null&&(F=Ke);const Et=G.isMesh&&G.matrixWorld.determinantAffine()<0,xt=ry(A,F,Y,$,G);vt.setMaterial($,Et);let wt=Y.index,Rt=1;if($.wireframe===!0){if(wt=O.getWireframeAttribute(Y),wt===void 0)return;Rt=2}const Bt=Y.drawRange,Zt=Y.attributes.position;let At=Bt.start*Rt,Jt=(Bt.start+Bt.count)*Rt;yt!==null&&(At=Math.max(At,yt.start*Rt),Jt=Math.min(Jt,(yt.start+yt.count)*Rt)),wt!==null?(At=Math.max(At,0),Jt=Math.min(Jt,wt.count)):Zt!=null&&(At=Math.max(At,0),Jt=Math.min(Jt,Zt.count));const De=Jt-At;if(De<0||De===1/0)return;ft.setup(G,$,xt,Y,wt);let _e,ve=J;if(wt!==null&&(_e=S.get(wt),ve=gt,ve.setIndex(_e)),G.isMesh)$.wireframe===!0?(vt.setLineWidth($.wireframeLinewidth*ze()),ve.setMode(U.LINES)):ve.setMode(U.TRIANGLES);else if(G.isLine){let on=$.linewidth;on===void 0&&(on=1),vt.setLineWidth(on*ze()),G.isLineSegments?ve.setMode(U.LINES):G.isLineLoop?ve.setMode(U.LINE_LOOP):ve.setMode(U.LINE_STRIP)}else G.isPoints?ve.setMode(U.POINTS):G.isSprite&&ve.setMode(U.TRIANGLES);if(G.isBatchedMesh)if(xe.get("WEBGL_multi_draw"))ve.renderMultiDraw(G._multiDrawStarts,G._multiDrawCounts,G._multiDrawCount);else{const on=G._multiDrawStarts,Tt=G._multiDrawCounts,pn=G._multiDrawCount,oe=wt?S.get(wt).bytesPerElement:1,ps=Nt.get($).currentProgram.getUniforms();for(let an=0;an<pn;an++)ps.setValue(U,"_gl_DrawID",an),ve.render(on[an]/oe,Tt[an])}else if(G.isInstancedMesh)ve.renderInstances(At,De,G.count);else if(Y.isInstancedBufferGeometry){const on=Y._maxInstanceCount!==void 0?Y._maxInstanceCount:1/0,Tt=Math.min(Y.instanceCount,on);ve.renderInstances(At,De,Tt)}else ve.render(At,De)};function rf(A,F,Y,$){L!==null&&A.isNodeMaterial&&L.setObject($,A),Yt===!0&&tt.setState(A,Y,!1),A.transparent===!0&&A.side===pi&&A.forceSinglePass===!1?(A.side=Ve,A.needsUpdate=!0,Gr(A,F,$),A.side=Bs,A.needsUpdate=!0,Gr(A,F,$),A.side=pi):Gr(A,F,$)}this.compile=function(A,F,Y=null){Y===null&&(Y=A),L!==null&&L.renderStart(A,F,Y),M=Q.get(Y),M.init(F),y.push(M),Y.traverseVisible(function(G){G.isLight&&G.layers.test(F.layers)&&(M.pushLight(G),G.castShadow&&M.pushShadow(G))}),A!==Y&&A.traverseVisible(function(G){G.isLight&&G.layers.test(F.layers)&&(M.pushLight(G),G.castShadow&&M.pushShadow(G))}),M.setupLights(),L!==null&&L.updateLights(M.state.lightsArray),Ae=this.localClippingEnabled,Yt=tt.init(this.clippingPlanes,Ae),Yt===!0&&tt.setGlobalState(this.clippingPlanes,F),L!==null&&mt.render(M.state.shadowsArray,Y,F);const $=new Set;return A.traverse(function(G){if(!(G.isMesh||G.isPoints||G.isLine||G.isSprite))return;const yt=G.material;if(yt)if(Array.isArray(yt))for(let Et=0;Et<yt.length;Et++){const xt=yt[Et];rf(xt,Y,F,G),$.add(xt)}else rf(yt,Y,F,G),$.add(yt)}),M=y.pop(),L!==null&&L.renderEnd(),$},this.compileAsync=function(A,F,Y=null){const $=this.compile(A,F,Y);return new Promise(G=>{function yt(){if($.forEach(function(Et){const wt=Nt.get(Et).currentProgram;(wt===void 0||wt.isReady())&&$.delete(Et)}),$.size===0){G(A);return}setTimeout(yt,10)}xe.get("KHR_parallel_shader_compile")!==null?yt():setTimeout(yt,10)})};let lc=null;function iy(A){lc&&lc(A)}function of(){fs.stop()}function af(){fs.start()}const fs=new sv;fs.setAnimationLoop(iy),typeof self<"u"&&fs.setContext(self),this.setAnimationLoop=function(A){lc=A,at.setAnimationLoop(A),A===null?fs.stop():fs.start()},at.addEventListener("sessionstart",of),at.addEventListener("sessionend",af),this.render=function(A,F){if(F!==void 0&&F.isCamera!==!0){ae("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(I===!0)return;L!==null&&L.renderStart(A,F);const Y=at.enabled===!0&&at.isPresenting===!0,$=R!==null&&(et===null||Y)&&R.begin(C,et);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),F.parent===null&&F.matrixWorldAutoUpdate===!0&&F.updateMatrixWorld(),at.enabled===!0&&at.isPresenting===!0&&(R===null||R.isCompositing()===!1)&&(at.cameraAutoUpdate===!0&&at.updateCamera(F),F=at.getCamera()),A.isScene===!0&&A.onBeforeRender(C,A,F,et),M=Q.get(A,y.length),M.init(F),M.state.textureUnits=kt.getTextureUnits(),y.push(M),ce.multiplyMatrices(F.projectionMatrix,F.matrixWorldInverse),F.isArrayCamera?ie.setFromArrayCamera(F):_t.setFromProjectionMatrix(ce,Zn,F.reversedDepth),Ae=this.localClippingEnabled,Yt=tt.init(this.clippingPlanes,Ae),T=ut.get(A,x.length),T.init(),x.push(T),this.info.render.frame++,at.enabled===!0&&at.isPresenting===!0){const Et=C.xr.getDepthSensingMesh();Et!==null&&cc(Et,F,-1/0,C.sortObjects)}cc(A,F,0,C.sortObjects),T.finish(),L!==null&&L.updateLights(M.state.lightsArray),C.sortObjects===!0&&T.sort(rt,Ct),Ze=at.enabled===!1||at.isPresenting===!1||at.hasDepthSensing()===!1,Ze&&N.addToRenderList(T,A),this.info.autoReset===!0&&this.info.reset(),Yt===!0&&tt.beginShadows();const G=M.state.shadowsArray;if(mt.render(G,A,F),Yt===!0&&tt.endShadows(),($&&R.hasRenderPass())===!1){const Et=T.opaque,xt=T.transmissive;if(M.setupLights(),F.isArrayCamera){const wt=F.cameras;if(xt.length>0)for(let Rt=0,Bt=wt.length;Rt<Bt;Rt++){const Zt=wt[Rt];cf(Et,xt,A,Zt)}Ze&&N.render(A);for(let Rt=0,Bt=wt.length;Rt<Bt;Rt++){const Zt=wt[Rt];lf(T,A,Zt,Zt.viewport)}}else xt.length>0&&cf(Et,xt,A,F),Ze&&N.render(A),lf(T,A,F)}et!==null&&z===0&&(kt.updateMultisampleRenderTarget(et),kt.updateRenderTargetMipmap(et)),$&&R.end(C),A.isScene===!0&&A.onAfterRender(C,A,F),ft.resetDefaultState(),X=-1,q=null,y.pop(),y.length>0?(M=y[y.length-1],kt.setTextureUnits(M.state.textureUnits),Yt===!0&&tt.setGlobalState(C.clippingPlanes,M.state.camera)):M=null,x.pop(),x.length>0?T=x[x.length-1]:T=null,L!==null&&L.renderEnd()};function cc(A,F,Y,$){if(A.visible===!1)return;if(A.layers.test(F.layers)){if(A.isGroup)Y=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(F);else if(A.isLight)M.pushLight(A),A.castShadow&&M.pushShadow(A);else if(A.isSprite){const Et=F.isArrayCamera?ie:_t;if(!A.frustumCulled||A.intersectsFrustum(Et)){$&&Pe.setFromMatrixPosition(A.matrixWorld).applyMatrix4(ce);const xt=st.update(A),wt=A.material;wt.visible&&T.push(A,xt,wt,Y,Pe.z,null,F)}}else if(A.isMesh||A.isLine||A.isPoints){const Et=F.isArrayCamera?ie:_t;if(!A.frustumCulled||A.intersectsFrustum(Et)){const xt=st.update(A),wt=A.material;if($&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),Pe.copy(A.boundingSphere.center)):(xt.boundingSphere===null&&xt.computeBoundingSphere(),Pe.copy(xt.boundingSphere.center)),Pe.applyMatrix4(A.matrixWorld).applyMatrix4(ce)),Array.isArray(wt)){const Rt=xt.groups;for(let Bt=0,Zt=Rt.length;Bt<Zt;Bt++){const At=Rt[Bt],Jt=wt[At.materialIndex];Jt&&Jt.visible&&T.push(A,xt,Jt,Y,Pe.z,At,F)}}else wt.visible&&T.push(A,xt,wt,Y,Pe.z,null,F)}}}const yt=A.children;for(let Et=0,xt=yt.length;Et<xt;Et++)cc(yt[Et],F,Y,$)}function lf(A,F,Y,$){const{opaque:G,transmissive:yt,transparent:Et}=A;M.setupLightsView(Y),Yt===!0&&tt.setGlobalState(C.clippingPlanes,Y),$&&vt.viewport(Z.copy($)),G.length>0&&Qo(G,F,Y),yt.length>0&&Qo(yt,F,Y),Et.length>0&&Qo(Et,F,Y),vt.buffers.depth.setTest(!0),vt.buffers.depth.setMask(!0),vt.buffers.color.setMask(!0),vt.setPolygonOffset(!1)}function cf(A,F,Y,$){if((Y.isScene===!0?Y.overrideMaterial:null)!==null)return;if(M.state.transmissionRenderTarget[$.id]===void 0){const At=xe.has("EXT_color_buffer_half_float")||xe.has("EXT_color_buffer_float");M.state.transmissionRenderTarget[$.id]=new ni(1,1,{generateMipmaps:!0,type:At?xi:Cn,minFilter:ss,samples:Math.max(4,pe.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Qt.workingColorSpace})}const yt=M.state.transmissionRenderTarget[$.id],Et=$.viewport||Z;yt.setSize(Et.z*C.transmissionResolutionScale,Et.w*C.transmissionResolutionScale);const xt=C.getRenderTarget(),wt=C.getActiveCubeFace(),Rt=C.getActiveMipmapLevel();C.setRenderTarget(yt),C.getClearColor(K),lt=C.getClearAlpha(),lt<1&&C.setClearColor(16777215,.5),C.clear(),Ze&&N.render(Y);const Bt=C.toneMapping;C.toneMapping=ki;const Zt=$.viewport;if($.viewport!==void 0&&($.viewport=void 0),M.setupLightsView($),Yt===!0&&tt.setGlobalState(C.clippingPlanes,$),Qo(A,Y,$),kt.updateMultisampleRenderTarget(yt),kt.updateRenderTargetMipmap(yt),xe.has("WEBGL_multisampled_render_to_texture")===!1){let At=!1;for(let Jt=0,De=F.length;Jt<De;Jt++){const _e=F[Jt],{object:ve,geometry:on,material:Tt,group:pn}=_e;if(Tt.side===pi&&ve.layers.test($.layers)){const oe=Tt.side;Tt.side=Ve,Tt.needsUpdate=!0,hf(ve,Y,$,on,Tt,pn),Tt.side=oe,Tt.needsUpdate=!0,At=!0}}At===!0&&(kt.updateMultisampleRenderTarget(yt),kt.updateRenderTargetMipmap(yt))}C.setRenderTarget(xt,wt,Rt),C.setClearColor(K,lt),Zt!==void 0&&($.viewport=Zt),C.toneMapping=Bt}function Qo(A,F,Y){const $=F.isScene===!0?F.overrideMaterial:null;for(let G=0,yt=A.length;G<yt;G++){const Et=A[G],{object:xt,geometry:wt,group:Rt}=Et;let Bt=Et.material;Bt.allowOverride===!0&&$!==null&&(Bt=$),xt.layers.test(Y.layers)&&hf(xt,F,Y,wt,Bt,Rt)}}function hf(A,F,Y,$,G,yt){L!==null&&G.isNodeMaterial&&L.setObject(A,G),A.onBeforeRender(C,F,Y,$,G,yt),A.modelViewMatrix.multiplyMatrices(Y.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),G.onBeforeRender(C,F,Y,$,A,yt),G.transparent===!0&&G.side===pi&&G.forceSinglePass===!1?(G.side=Ve,G.needsUpdate=!0,C.renderBufferDirect(Y,F,$,G,A,yt),G.side=Bs,G.needsUpdate=!0,C.renderBufferDirect(Y,F,$,G,A,yt),G.side=pi):C.renderBufferDirect(Y,F,$,G,A,yt),A.onAfterRender(C,F,Y,$,G,yt)}function uf(A){let F=0;for(const Y of A)Y.texture!==null&&F++;return F}function Gr(A,F,Y){F.isScene!==!0&&(F=Ke);const $=Nt.get(A),G=M.state.lights,yt=M.state.shadowsArray,Et=G.state.version,xt=j.getParameters(A,G.state,yt,F,Y,M.state.lightProbeGridArray),wt=j.getProgramCacheKey(xt);let Rt=$.programs;$.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?F.environment:null,$.fog=F.fog;const Bt=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;$.envMap=b.get(A.envMap||$.environment,Bt),$.envMapRotation=$.environment!==null&&A.envMap===null?F.environmentRotation:A.envMapRotation,Rt===void 0&&(A.addEventListener("dispose",he),Rt=new Map,$.programs=Rt,$.programVariants=new Map);let Zt=Rt.get(wt);if(Zt!==void 0){if($.currentProgram===Zt&&$.lightsStateVersion===Et)return ff(A,xt),Zt}else xt.uniforms=j.getUniforms(A),L!==null&&A.isNodeMaterial&&L.build(A,Y,xt),A.onBeforeCompile(xt,C),Zt=j.acquireProgram(xt,wt),Rt.set(wt,Zt),$.uniforms=xt.uniforms;const At=$.uniforms;return(!A.isShaderMaterial&&!A.isRawShaderMaterial||A.clipping===!0)&&(At.clippingPlanes=tt.uniform),ff(A,xt),$.needsLights=ay(A),$.lightsStateVersion=Et,$.needsLights&&(At.ambientLightColor.value=G.state.ambient,At.lightProbe.value=G.state.probe,At.sunLights.value=G.state.sun,At.sunLightShadows.value=G.state.sunShadow,At.directionalLights.value=G.state.directional,At.directionalLightShadows.value=G.state.directionalShadow,At.spotLights.value=G.state.spot,At.spotLightShadows.value=G.state.spotShadow,At.rectAreaLights.value=G.state.rectArea,At.ltc_1.value=G.state.rectAreaLTC1,At.ltc_2.value=G.state.rectAreaLTC2,At.pointLights.value=G.state.point,At.pointLightShadows.value=G.state.pointShadow,At.hemisphereLights.value=G.state.hemi,At.sunShadowMatrix.value=G.state.sunShadowMatrix,At.sunShadowCascade.value=G.state.sunShadowCascade,At.directionalShadowMatrix.value=G.state.directionalShadowMatrix,At.spotLightMatrix.value=G.state.spotLightMatrix,At.spotLightMap.value=G.state.spotLightMap,At.pointShadowMatrix.value=G.state.pointShadowMatrix),$.numLightProbeGrids=uf(M.state.lightProbeGridArray),$.currentProgram=Zt,$.uniformsList=null,Zt}function sy(A,F,Y,$,G){const yt=Nt.get(A),Et=yt.currentProgram.id+","+$+","+G;let xt=yt.programVariants.get(Et);return xt===void 0?(xt=Gr(A,F,Y),yt.programVariants.set(Et,xt)):(yt.currentProgram=xt,yt.uniformsList=null,yt.outputColorSpace=$,yt.toneMapping=G),xt}function df(A){if(A.uniformsList===null){const F=A.currentProgram.getUniforms();A.uniformsList=dl.seqWithValue(F.seq,A.uniforms)}return A.uniformsList}function ff(A,F){const Y=Nt.get(A);Y.outputColorSpace=F.outputColorSpace,Y.batching=F.batching,Y.batchingColor=F.batchingColor,Y.instancing=F.instancing,Y.instancingColor=F.instancingColor,Y.instancingMorph=F.instancingMorph,Y.skinning=F.skinning,Y.morphTargets=F.morphTargets,Y.morphNormals=F.morphNormals,Y.morphColors=F.morphColors,Y.morphTargetsCount=F.morphTargetsCount,Y.numClippingPlanes=F.numClippingPlanes,Y.numIntersection=F.numClipIntersection,Y.vertexAlphas=F.vertexAlphas,Y.vertexTangents=F.vertexTangents,Y.toneMapping=F.toneMapping}function ry(A,F,Y,$,G){F.isScene!==!0&&(F=Ke),kt.resetTextureUnits();const yt=F.fog,Et=$.isMeshStandardMaterial||$.isMeshLambertMaterial||$.isMeshPhongMaterial?F.environment:null,xt=et===null?C.outputColorSpace:et.isXRRenderTarget===!0?et.texture.colorSpace:Qt.workingColorSpace,wt=$.isMeshStandardMaterial||$.isMeshLambertMaterial&&!$.envMap||$.isMeshPhongMaterial&&!$.envMap,Rt=b.get($.envMap||Et,wt),Bt=$.vertexColors===!0&&!!Y.attributes.color&&Y.attributes.color.itemSize===4,Zt=!!Y.attributes.tangent&&(!!$.normalMap||$.anisotropy>0),At=!!Y.morphAttributes.position,Jt=!!Y.morphAttributes.normal,De=!!Y.morphAttributes.color;let _e=ki;$.toneMapped&&(et===null||et.isXRRenderTarget===!0)&&(_e=C.toneMapping);const ve=Y.morphAttributes.position||Y.morphAttributes.normal||Y.morphAttributes.color,on=ve!==void 0?ve.length:0,Tt=Nt.get($),pn=M.state.lights;if(Yt===!0&&(Ae===!0||A!==q)){const Me=A===q&&$.id===X;tt.setState($,A,Me)}let oe=!1,ps=!1;$.version===Tt.__version?Tt.needsLights&&Tt.lightsStateVersion!==pn.state.version||G.isBatchedMesh&&Tt.batching===!1||!G.isBatchedMesh&&Tt.batching===!0||G.isBatchedMesh&&Tt.batchingColor===!0&&G._colorsTexture===null||G.isBatchedMesh&&Tt.batchingColor===!1&&G._colorsTexture!==null||G.isInstancedMesh&&Tt.instancing===!1||!G.isInstancedMesh&&Tt.instancing===!0||G.isSkinnedMesh&&Tt.skinning===!1||!G.isSkinnedMesh&&Tt.skinning===!0||G.isInstancedMesh&&Tt.instancingColor===!0&&G.instanceColor===null||G.isInstancedMesh&&Tt.instancingColor===!1&&G.instanceColor!==null||G.isInstancedMesh&&Tt.instancingMorph===!0&&G.morphTexture===null||G.isInstancedMesh&&Tt.instancingMorph===!1&&G.morphTexture!==null||Tt.envMap!==Rt||$.fog===!0&&Tt.fog!==yt||Tt.numClippingPlanes!==void 0&&(Tt.numClippingPlanes!==tt.numPlanes||Tt.numIntersection!==tt.numIntersection)||Tt.vertexAlphas!==Bt||Tt.vertexTangents!==Zt||Tt.morphTargets!==At||Tt.morphNormals!==Jt||Tt.morphColors!==De||Tt.morphTargetsCount!==on||Tt.numLightProbeGrids!==uf(M.state.lightProbeGridArray)?oe=!0:(Tt.outputColorSpace!==xt||Tt.toneMapping!==_e)&&(ps=!0):(oe=!0,Tt.__version=$.version);let an=Tt.currentProgram;(oe===!0||ps===!0)&&(an=ps===!0?sy($,F,G,xt,_e):Gr($,F,G),L&&$.isNodeMaterial&&L.onUpdateProgram($,an,Tt));let ta=!1,$i=!1,ms=!1;const ne=an.getUniforms(),tn=Tt.uniforms;if(vt.useProgram(an.program)&&(ta=!0,$i=!0,ms=!0),$.id!==X&&(X=$.id,$i=!0),ta||q!==A){vt.buffers.depth.getReversed()&&A.reversedDepth!==!0&&(A._reversedDepth=!0,A.updateProjectionMatrix()),ne.setValue(U,"projectionMatrix",A.projectionMatrix),ne.setValue(U,"viewMatrix",A.matrixWorldInverse);const je=ne.map.cameraPosition;je!==void 0&&je.setValue(U,sn.setFromMatrixPosition(A.matrixWorld)),pe.logarithmicDepthBuffer&&ne.setValue(U,"logDepthBufFC",2/(Math.log(A.far+1)/Math.LN2)),($.isMeshPhongMaterial||$.isMeshToonMaterial||$.isMeshLambertMaterial||$.isMeshBasicMaterial||$.isMeshStandardMaterial||$.isShaderMaterial)&&ne.setValue(U,"isOrthographic",A.isOrthographicCamera===!0),q!==A&&(q=A,$i=!0,ms=!0)}if(Tt.needsLights&&(pn.state.sunShadowMap.length>0&&ne.setValue(U,"sunShadowMap",pn.state.sunShadowMap,kt),pn.state.directionalShadowMap.length>0&&ne.setValue(U,"directionalShadowMap",pn.state.directionalShadowMap,kt),pn.state.spotShadowMap.length>0&&ne.setValue(U,"spotShadowMap",pn.state.spotShadowMap,kt),pn.state.pointShadowMap.length>0&&ne.setValue(U,"pointShadowMap",pn.state.pointShadowMap,kt)),G.isSkinnedMesh){ne.setOptional(U,G,"bindMatrix"),ne.setOptional(U,G,"bindMatrixInverse");const Me=G.skeleton;Me&&(Me.boneTexture===null&&Me.computeBoneTexture(),ne.setValue(U,"boneTexture",Me.boneTexture,kt))}G.isBatchedMesh&&(ne.setOptional(U,G,"batchingTexture"),ne.setValue(U,"batchingTexture",G._matricesTexture,kt),ne.setOptional(U,G,"batchingIdTexture"),ne.setValue(U,"batchingIdTexture",G._indirectTexture,kt),ne.setOptional(U,G,"batchingColorTexture"),G._colorsTexture!==null&&ne.setValue(U,"batchingColorTexture",G._colorsTexture,kt));const zn=Y.morphAttributes;if((zn.position!==void 0||zn.normal!==void 0||zn.color!==void 0)&&it.update(G,Y,an),($i||Tt.receiveShadow!==G.receiveShadow)&&(Tt.receiveShadow=G.receiveShadow,ne.setValue(U,"receiveShadow",G.receiveShadow)),($.isMeshStandardMaterial||$.isMeshLambertMaterial||$.isMeshPhongMaterial)&&$.envMap===null&&F.environment!==null&&(tn.envMapIntensity.value=F.environmentIntensity),tn.dfgLUT!==void 0&&(tn.dfgLUT.value=GR()),$i){if(ne.setValue(U,"toneMappingExposure",C.toneMappingExposure),Tt.needsLights&&oy(tn,ms),yt&&$.fog===!0&&ct.refreshFogUniforms(tn,yt),ct.refreshMaterialUniforms(tn,$,V,nt,M.state.transmissionRenderTarget[A.id]),Tt.needsLights&&Tt.numLightProbeGrids>0){const Me=w;let je=0;for(const bi of M.state.lightProbeGridArray)bi.texture!==null&&(Me.textures[je]=bi.texture,Me.min[je]=bi.boundingBox.min,Me.max[je]=bi.boundingBox.max,Me.resolution[je]=bi.resolution,je++);for(const bi in Me)Me[bi].length=je;tn.probesSH.value=Me.textures,tn.probesMin.value=Me.min,tn.probesMax.value=Me.max,tn.probesResolution.value=Me.resolution}dl.upload(U,df(Tt),tn,kt)}if($.isShaderMaterial&&$.uniformsNeedUpdate===!0&&(dl.upload(U,df(Tt),tn,kt),$.uniformsNeedUpdate=!1),$.isSpriteMaterial&&ne.setValue(U,"center",G.center),ne.setValue(U,"modelViewMatrix",G.modelViewMatrix),ne.setValue(U,"normalMatrix",G.normalMatrix),ne.setValue(U,"modelMatrix",G.matrixWorld),$.uniformsGroups!==void 0){const Me=$.uniformsGroups;for(let je=0,bi=Me.length;je<bi;je++){const mf=Me[je];Lt.update(mf,an),Lt.bind(mf,an)}}return an}function oy(A,F){A.ambientLightColor.needsUpdate=F,A.lightProbe.needsUpdate=F,A.sunLights.needsUpdate=F,A.sunLightShadows.needsUpdate=F,A.directionalLights.needsUpdate=F,A.directionalLightShadows.needsUpdate=F,A.pointLights.needsUpdate=F,A.pointLightShadows.needsUpdate=F,A.spotLights.needsUpdate=F,A.spotLightShadows.needsUpdate=F,A.rectAreaLights.needsUpdate=F,A.hemisphereLights.needsUpdate=F}function ay(A){return A.isMeshLambertMaterial||A.isMeshToonMaterial||A.isMeshPhongMaterial||A.isMeshStandardMaterial||A.isShadowMaterial||A.isShaderMaterial&&A.lights===!0}this.getActiveCubeFace=function(){return H},this.getActiveMipmapLevel=function(){return z},this.getRenderTarget=function(){return et},this.setRenderTargetTextures=function(A,F,Y){const $=Nt.get(A);$.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,$.__autoAllocateDepthBuffer===!1&&($.__useRenderToTexture=!1),Nt.get(A.texture).__webglTexture=F,Nt.get(A.depthTexture).__webglTexture=$.__autoAllocateDepthBuffer?void 0:Y,$.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,F){const Y=Nt.get(A);Y.__webglFramebuffer=F,Y.__useDefaultFramebuffer=F===void 0},this.setRenderTarget=function(A,F=0,Y=0){et=A,H=F,z=Y;let $=null,G=!1,yt=!1;if(A){const xt=Nt.get(A);if(xt.__useDefaultFramebuffer!==void 0){vt.bindFramebuffer(U.FRAMEBUFFER,xt.__webglFramebuffer),Z.copy(A.viewport),dt.copy(A.scissor),Mt=A.scissorTest,vt.viewport(Z),vt.scissor(dt),vt.setScissorTest(Mt),X=-1;return}else if(xt.__webglFramebuffer===void 0)kt.setupRenderTarget(A);else if(xt.__hasExternalTextures)kt.rebindTextures(A,Nt.get(A.texture).__webglTexture,Nt.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){const Bt=A.depthTexture;if(xt.__boundDepthTexture!==Bt){if(Bt!==null&&Nt.has(Bt)&&(A.width!==Bt.image.width||A.height!==Bt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");kt.setupDepthRenderbuffer(A)}}const wt=A.texture;(wt.isData3DTexture||wt.isDataArrayTexture||wt.isCompressedArrayTexture)&&(yt=!0);const Rt=Nt.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(Array.isArray(Rt[F])?$=Rt[F][Y]:$=Rt[F],G=!0):A.samples>0&&kt.useMultisampledRTT(A)===!1?$=Nt.get(A).__webglMultisampledFramebuffer:Array.isArray(Rt)?$=Rt[Y]:$=Rt,Z.copy(A.viewport),dt.copy(A.scissor),Mt=A.scissorTest}else Z.copy(ot).multiplyScalar(V).floor(),dt.copy(Pt).multiplyScalar(V).floor(),Mt=Wt;if(Y!==0&&($=D),vt.bindFramebuffer(U.FRAMEBUFFER,$)&&vt.drawBuffers(A,$),vt.viewport(Z),vt.scissor(dt),vt.setScissorTest(Mt),G){const xt=Nt.get(A.texture);U.framebufferTexture2D(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_CUBE_MAP_POSITIVE_X+F,xt.__webglTexture,Y)}else if(yt){const xt=F;for(let wt=0;wt<A.textures.length;wt++){const Rt=Nt.get(A.textures[wt]);U.framebufferTextureLayer(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0+wt,Rt.__webglTexture,Y,xt)}}else if(A!==null&&Y!==0){const xt=Nt.get(A.texture);U.framebufferTexture2D(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_2D,xt.__webglTexture,Y)}X=-1};function pf(A){const F=Nt.get(A);return(F.__readFormat!==A.format||F.__readType!==A.type)&&(F.__readFormat=A.format,F.__readType=A.type,F.__formatReadable=pe.textureFormatReadable(A.format),F.__typeReadable=pe.textureTypeReadable(A.type)),F}this.readRenderTargetPixels=function(A,F,Y,$,G,yt,Et,xt=0){if(!(A&&A.isWebGLRenderTarget)){ae("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let wt=Nt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&Et!==void 0&&(wt=wt[Et],Array.isArray(wt)&&(wt=wt[0])),wt){vt.bindFramebuffer(U.FRAMEBUFFER,wt);try{const Rt=A.textures[xt],Bt=Rt.format,Zt=Rt.type;A.textures.length>1&&U.readBuffer(U.COLOR_ATTACHMENT0+xt);const At=pf(Rt);if(At.__formatReadable===!1){ae("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(At.__typeReadable===!1){ae("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}F>=0&&F<=A.width-$&&Y>=0&&Y<=A.height-G&&U.readPixels(F,Y,$,G,ht.convert(Bt),ht.convert(Zt),yt)}finally{const Rt=et!==null?Nt.get(et).__webglFramebuffer:null;vt.bindFramebuffer(U.FRAMEBUFFER,Rt)}}},this.readRenderTargetPixelsAsync=async function(A,F,Y,$,G,yt,Et,xt=0){if(!(A&&A.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let wt=Nt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&Et!==void 0&&(wt=wt[Et],Array.isArray(wt)&&(wt=wt[0])),wt)if(F>=0&&F<=A.width-$&&Y>=0&&Y<=A.height-G){vt.bindFramebuffer(U.FRAMEBUFFER,wt);const Rt=A.textures[xt],Bt=Rt.format,Zt=Rt.type;A.textures.length>1&&U.readBuffer(U.COLOR_ATTACHMENT0+xt);const At=pf(Rt);if(At.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(At.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");const Jt=U.createBuffer();U.bindBuffer(U.PIXEL_PACK_BUFFER,Jt),U.bufferData(U.PIXEL_PACK_BUFFER,yt.byteLength,U.STREAM_READ),U.readPixels(F,Y,$,G,ht.convert(Bt),ht.convert(Zt),0),U.bindBuffer(U.PIXEL_PACK_BUFFER,null);const De=et!==null?Nt.get(et).__webglFramebuffer:null;vt.bindFramebuffer(U.FRAMEBUFFER,De);const _e=U.fenceSync(U.SYNC_GPU_COMMANDS_COMPLETE,0);return U.flush(),await eE(U,_e,4),U.bindBuffer(U.PIXEL_PACK_BUFFER,Jt),U.getBufferSubData(U.PIXEL_PACK_BUFFER,0,yt),U.bindBuffer(U.PIXEL_PACK_BUFFER,null),U.deleteBuffer(Jt),U.deleteSync(_e),yt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(A,F=null,Y=0){const $=Math.pow(2,-Y),G=Math.floor(A.image.width*$),yt=Math.floor(A.image.height*$),Et=F!==null?F.x:0,xt=F!==null?F.y:0;kt.setTexture2D(A,0),U.copyTexSubImage2D(U.TEXTURE_2D,Y,0,0,Et,xt,G,yt),vt.unbindTexture()},this.copyTextureToTexture=function(A,F,Y=null,$=null,G=0,yt=0){let Et,xt,wt,Rt,Bt,Zt,At,Jt,De;const _e=A.isCompressedTexture?A.mipmaps[yt]:A.image;if(Y!==null)Et=Y.max.x-Y.min.x,xt=Y.max.y-Y.min.y,wt=Y.isBox3?Y.max.z-Y.min.z:1,Rt=Y.min.x,Bt=Y.min.y,Zt=Y.isBox3?Y.min.z:0;else{const ne=Math.pow(2,-G);Et=Math.floor(_e.width*ne),xt=Math.floor(_e.height*ne),A.isDataArrayTexture?wt=_e.depth:A.isData3DTexture?wt=Math.floor(_e.depth*ne):wt=1,Rt=0,Bt=0,Zt=0}$!==null?(At=$.x,Jt=$.y,De=$.z):(At=0,Jt=0,De=0);const ve=ht.convert(F.format),on=ht.convert(F.type);let Tt;F.isData3DTexture?(kt.setTexture3D(F,0),Tt=U.TEXTURE_3D):F.isDataArrayTexture||F.isCompressedArrayTexture?(kt.setTexture2DArray(F,0),Tt=U.TEXTURE_2D_ARRAY):(kt.setTexture2D(F,0),Tt=U.TEXTURE_2D),vt.activeTexture(U.TEXTURE0),vt.pixelStorei(U.UNPACK_FLIP_Y_WEBGL,F.flipY),vt.pixelStorei(U.UNPACK_PREMULTIPLY_ALPHA_WEBGL,F.premultiplyAlpha),vt.pixelStorei(U.UNPACK_ALIGNMENT,F.unpackAlignment);const pn=vt.getParameter(U.UNPACK_ROW_LENGTH),oe=vt.getParameter(U.UNPACK_IMAGE_HEIGHT),ps=vt.getParameter(U.UNPACK_SKIP_PIXELS),an=vt.getParameter(U.UNPACK_SKIP_ROWS),ta=vt.getParameter(U.UNPACK_SKIP_IMAGES);vt.pixelStorei(U.UNPACK_ROW_LENGTH,_e.width),vt.pixelStorei(U.UNPACK_IMAGE_HEIGHT,_e.height),vt.pixelStorei(U.UNPACK_SKIP_PIXELS,Rt),vt.pixelStorei(U.UNPACK_SKIP_ROWS,Bt),vt.pixelStorei(U.UNPACK_SKIP_IMAGES,Zt);const $i=A.isDataArrayTexture||A.isData3DTexture,ms=F.isDataArrayTexture||F.isData3DTexture;if(A.isDepthTexture){const ne=Nt.get(A),tn=Nt.get(F),zn=Nt.get(ne.__renderTarget),Me=Nt.get(tn.__renderTarget);vt.bindFramebuffer(U.READ_FRAMEBUFFER,zn.__webglFramebuffer),vt.bindFramebuffer(U.DRAW_FRAMEBUFFER,Me.__webglFramebuffer);for(let je=0;je<wt;je++)$i&&(U.framebufferTextureLayer(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,Nt.get(A).__webglTexture,G,Zt+je),U.framebufferTextureLayer(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,Nt.get(F).__webglTexture,yt,De+je)),U.blitFramebuffer(Rt,Bt,Rt+Et,Bt+xt,At,Jt,At+Et,Jt+xt,U.DEPTH_BUFFER_BIT,U.NEAREST);vt.bindFramebuffer(U.READ_FRAMEBUFFER,null),vt.bindFramebuffer(U.DRAW_FRAMEBUFFER,null)}else if(G!==0||A.isRenderTargetTexture||Nt.has(A)){const ne=Nt.get(A),tn=Nt.get(F);vt.bindFramebuffer(U.READ_FRAMEBUFFER,P),vt.bindFramebuffer(U.DRAW_FRAMEBUFFER,B);for(let zn=0;zn<wt;zn++)$i?U.framebufferTextureLayer(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,ne.__webglTexture,G,Zt+zn):U.framebufferTexture2D(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_2D,ne.__webglTexture,G),ms?U.framebufferTextureLayer(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,tn.__webglTexture,yt,De+zn):U.framebufferTexture2D(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_2D,tn.__webglTexture,yt),G!==0?U.blitFramebuffer(Rt,Bt,Rt+Et,Bt+xt,At,Jt,At+Et,Jt+xt,U.COLOR_BUFFER_BIT,U.NEAREST):ms?U.copyTexSubImage3D(Tt,yt,At,Jt,De+zn,Rt,Bt,Et,xt):U.copyTexSubImage2D(Tt,yt,At,Jt,Rt,Bt,Et,xt);vt.bindFramebuffer(U.READ_FRAMEBUFFER,null),vt.bindFramebuffer(U.DRAW_FRAMEBUFFER,null)}else ms?A.isDataTexture||A.isData3DTexture?U.texSubImage3D(Tt,yt,At,Jt,De,Et,xt,wt,ve,on,_e.data):F.isCompressedArrayTexture?U.compressedTexSubImage3D(Tt,yt,At,Jt,De,Et,xt,wt,ve,_e.data):U.texSubImage3D(Tt,yt,At,Jt,De,Et,xt,wt,ve,on,_e):A.isDataTexture?U.texSubImage2D(U.TEXTURE_2D,yt,At,Jt,Et,xt,ve,on,_e.data):A.isCompressedTexture?U.compressedTexSubImage2D(U.TEXTURE_2D,yt,At,Jt,_e.width,_e.height,ve,_e.data):U.texSubImage2D(U.TEXTURE_2D,yt,At,Jt,Et,xt,ve,on,_e);vt.pixelStorei(U.UNPACK_ROW_LENGTH,pn),vt.pixelStorei(U.UNPACK_IMAGE_HEIGHT,oe),vt.pixelStorei(U.UNPACK_SKIP_PIXELS,ps),vt.pixelStorei(U.UNPACK_SKIP_ROWS,an),vt.pixelStorei(U.UNPACK_SKIP_IMAGES,ta),yt===0&&F.generateMipmaps===!0&&F.mipmapsAutoUpdate===!0&&U.generateMipmap(Tt),vt.unbindTexture()},this.initRenderTarget=function(A){Nt.get(A).__webglFramebuffer===void 0&&kt.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?kt.setTextureCube(A,0):A.isData3DTexture?kt.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?kt.setTexture2DArray(A,0):kt.setTexture2D(A,0),vt.unbindTexture()},this.resetState=function(){H=0,z=0,et=null,vt.reset(),ft.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Zn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;const e=this.getContext();e.drawingBufferColorSpace=Qt._getDrawingBufferColorSpace(t),e.unpackColorSpace=Qt._getUnpackColorSpace()}}const $m={core:1,rim:2.5},Gm=n=>n.toFixed(4),VR=`
  uniform int uFogOn;                // 0: nothing on this planet is fogged, misted or changing
  uniform highp sampler2D uFogCells; // cells x ${El} RGBA float (model/fog.ts cellRows)
  uniform int uFogN;                 // grid cells
  uniform int uFogWin;               // search window, cells either side of p's latitude index
  vec4 fogTex(int i, int row) { return texelFetch(uFogCells, ivec2(i, row), 0); }
  // The nearest grid cell to p.
  int fogNearest(vec3 p) {
    int i0 = uFogN <= 1 ? 0 : int(floor((1.0 - p.y) * 0.5 * float(uFogN - 1) + 0.5));
    float b1 = -2.0;
    int i1 = 0;
    for (int i = max(0, i0 - uFogWin); i <= min(uFogN - 1, i0 + uFogWin); i++) {
      float d = dot(p, fogTex(i, 2).xyz);
      if (d > b1) { b1 = d; i1 = i; }
    }
    return i1;
  }
`,mv=`
  uniform int uFogOn;      // 0: nothing on this planet is fogged, misted or changing
  uniform vec4 uFogPulse;  // the planet-clear pulse: xyz origin (surface frame), w progress (0: none)
  uniform vec3 uFogTeal;   // [OIII] teal, events only
  // Inverted lightness (art-direction §9's filter rule): the event rim.
  vec3 fogInvL(vec3 c) { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); return clamp(c + (1.0 - mx - mn), 0.0, 1.0); }
  vec3 fog(vec3 p, int b, vec3 c) {
    if (uFogOn == 0 || uFogPulse.w <= 0.0) return c;
    float s = uFogPulse.w;
    float e = (3.14159 * (1.0 - (1.0 - s) * (1.0 - s)) - acos(clamp(dot(p, uFogPulse.xyz), -1.0, 1.0))) / gPx;
    if (e >= 0.0 && e < ${Gm($m.rim)}) return e < ${Gm($m.core)} ? uFogTeal : fogInvL(c);
    return c;
  }
`,gv=`
  uniform float uFogSky;
  bool fogSkyOff() { return uFogSky > 0.5 && uFogOn == 0; }
`,xv=`
  ${VR}
  uniform mat4 uFogToSurface; // world → the surface's own frame
  bool fogHidesHaze(vec3 posW) {
    if (uFogOn == 0) return false;
    int i = fogNearest(normalize((uFogToSurface * vec4(posW, 1.0)).xyz));
    return fogTex(i, 0).x > 1.5 || fogTex(i, 1).x > 0.5;
  }
`,XR=`
  flat in vec4 vFog;
  in vec3 vLocal;
  uniform vec3 uMoonCloud[4]; // world.cloud: a fogged moon
  uniform vec3 uMoonMist[4];  // fog.mist: a misted moon's equator line
  uniform vec3 uMoonTeal[4];  // accent.teal: a fogged moon's cloud while it clears
  int moonRest(float level) { return level > 1.5 ? 2 : level > 0.5 ? 1 : 0; }
  vec3 moonFog(vec3 p, int b, vec3 c) {
    if (vFog.x < 0.5 && vFog.y < 0.5) return c;
    vec3 dp = dFdx(p), dq = dFdy(p);
    float px = max(1e-4, max(length(dp), length(dq)));
    int level = moonRest(vFog.x), from = moonRest(vFog.w);
    float d = acos(clamp(p.y, -1.0, 1.0)), s = vFog.z;
    bool teal = false;
    if (vFog.y > 0.5 && vFog.y < 1.5) {
      // a clear: the new level spreads from the north pole, the old one still ahead of it
      if (d > 3.2 * (1.0 - (1.0 - s) * (1.0 - s))) { teal = from == 2; level = from; }
    } else if (vFog.y > 1.5) {
      // a refog: the new level rolls in from the north pole, the old one still ahead of it
      if (3.14159 - d < 3.2 * (1.0 - s * s * (3.0 - 2.0 * s))) level = from;
    }
    if (level == 0) return c;
    if (level == 2) return teal ? uMoonTeal[b] : uMoonCloud[b];
    return abs(p.y) / px < 1.0 ? uMoonMist[b] : c;
  }
`,un={lava:{freq:3.2,cut:.25,half:1.5,tip:.55,pool:{scale:.3,share:.3}},ice:{freq:3.8,cut:.23,half:1.2,tip:.55,pool:{scale:.35,share:.27}},lift:{max:.35,from:.44,to:1.67},heroPx:40.8,floorPx:1},fl={freq:1.2,warp:1,drift:.5,layer:[.337,.39,.65]},Tn={lush:0,ocean:1,ice:2,desert:3,lava:4,toxic:7},le=n=>n.toFixed(3),vv=`
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
  float fbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * snoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
    return s / 0.9375 * 0.5 + 0.5;
  }
`,jd=`
  uniform vec3 uLight;
  uniform vec3 uBands;
  int band(vec3 n) {
    float d = dot(n, uLight);
    return d > uBands.z ? 3 : d > uBands.y ? 2 : d > uBands.x ? 1 : 0;
  }
`,_i=`
  uniform vec3 uEye;
  uniform vec4 uDepthTint[4];
  uniform bool uDepthOn;
  uniform vec2 uDepthStretch;
  vec3 depthFade(vec3 c, vec3 posW, float k) {
    if (!uDepthOn) return c;
    float d = distance(posW, uEye);
    float x = log(max(d, 1e-3) / ${le(vr.near)}) / log(${le(vr.far)} / ${le(vr.near)}) * 3.0;
    if (x > 1.0) x = x <= 2.0 + uDepthStretch.y ? 1.0 + (x - 1.0) * uDepthStretch.x : x - uDepthStretch.y;
    x = clamp(x, 0.0, 3.0);
    int i = int(min(floor(x), 2.0));
    vec4 tint = mix(uDepthTint[i], uDepthTint[i + 1], x - float(i));
    return mix(c, tint.rgb, tint.a * k);
  }
`,yv=`
  out vec3 vNormalW;
  out vec3 vPosW;
  out vec3 vLocal;
  void main() {
    #ifdef USE_INSTANCING
      mat4 m = modelMatrix * instanceMatrix;
    #else
      mat4 m = modelMatrix;
    #endif
    vLocal = position;
    vNormalW = normalize(transpose(inverse(mat3(m))) * normal);
    vec4 wp = m * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,qR=yv.replace("out vec3 vLocal;",`out vec3 vLocal;
  in vec4 aFog;
  flat out vec4 vFog;`).replace("vLocal = position;",`vLocal = position;
    vFog = aFog;`),YR=`
  ${jd}
  ${_i}
  uniform vec3 uRamp[4];
  in vec3 vNormalW;
  in vec3 vPosW;
  ${XR}
  void main() {
    int b = band(normalize(vNormalW));
    gl_FragColor = vec4(depthFade(moonFog(normalize(vLocal), b, uRamp[b]), vPosW, 1.0), 1.0);
  }
`,Ti={cuts:[.27,.5,.72,.9],core:[.1,.2],span:1.4,fade:.15},KR=`
  ${vv}
  ${_i}
  uniform vec3 uDisc[5];
  uniform vec3 uCorona[2];
  uniform vec2 uChurn; // (cos, sin) of the churn angle
  uniform vec2 uSpin;  // (cos, sin) of the disc's turn
  uniform mat4 modelMatrix;
  uniform mat4 projectionMatrix;
  in vec3 vPosW;
  void main() {
    vec3 c = modelMatrix[3].xyz;
    float R = length(modelMatrix[0].xyz) / ${le(Ti.span)};
    vec3 rd = normalize(vPosW - uEye), oc = uEye - c;
    float b = dot(oc, rd), h = b * b - (dot(oc, oc) - R * R);
    float tFar = h >= 0.0 ? -b + sqrt(h) : -1.0;
    vec3 hit, col;
    if (tFar > 0.0) {
      float tNear = -b - sqrt(h);
      hit = uEye + rd * (tNear > 0.0 ? tNear : tFar); // the far side when the eye is inside the star
      vec3 n = (hit - c) / R;
      float mu = abs(dot(n, rd)); // 1 at the centre of the disc, 0 at the limb (from inside too: the core ahead)
      vec3 p = vec3(uSpin.x * n.x + uSpin.y * n.z, n.y, uSpin.x * n.z - uSpin.y * n.x); // into the turning disc's frame
      float g = fbm(p * 2.6 + vec3(uChurn * 0.7, 0.0));         // churning cells
      float g2 = snoise(p * 6.5 + vec3(0.0, uChurn.yx * 0.45)); // fine granulation
      float off = (g - 0.5) * 0.42 + g2 * 0.05;                  // the wobble, at most 0.26 either way
      float r = sqrt(max(1.0 - mu * mu, 0.0));                  // off the disc's centre as seen, in star radii
      float m = mu + max(off, -0.26 * smoothstep(${le(Ti.core[0])}, ${le(Ti.core[1])}, r)); // the middle never cools
      col = uDisc[m > ${le(Ti.cuts[3])} ? 4 : m > ${le(Ti.cuts[2])} ? 3 : m > ${le(Ti.cuts[1])} ? 2 : m > ${le(Ti.cuts[0])} ? 1 : 0];
    } else {
      vec3 axis = normalize(oc);
      float facing = dot(rd, axis);
      if (facing >= 0.0) discard; // the plane is behind the eye
      hit = uEye - rd * (dot(oc, axis) / facing);
      vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec3 up = camUp - axis * dot(camUp, axis);
      up = dot(up, up) < 1e-6 ? vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) : normalize(up);
      vec3 right = normalize(cross(up, axis));
      vec2 uv = vec2(dot(hit - c, right), dot(hit - c, up)) / R;
      float r = length(uv);
      vec2 a = uv / r;
      float f = fbm(vec3(a * 1.7, 0.0) + vec3(0.0, uChurn * 0.55)); // lumps round the rim
      float f2 = fbm(vec3(a * 4.2, 3.0) + vec3(uChurn.yx * 0.35, 0.0));
      float crown = 1.035 + 0.16 * pow(max(f - 0.38, 0.0) * 2.2, 2.0) + 0.03 * f2;
      if (r > min(${le(Kn.halo)} + ${le(Kn.lump)} * f + ${le(Kn.grain)} * f2, ${le(Kn.reach)})) discard; // past the halo
      col = r < crown ? uCorona[0] : uCorona[1];
    }
    vec4 clip = projectionMatrix * viewMatrix * vec4(hit, 1.0);
    gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
    gl_FragColor = vec4(depthFade(col, hit, ${le(Ti.fade)}), 1.0);
  }
`,ZR=`
  vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  // Integer cell hash (pcg3d), bit-exact on the CPU (noise.ts cellHash).
  uvec3 pcg3d(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    return v;
  }
  vec3 cellHash(vec3 c) { return vec3(pcg3d(uvec3(ivec3(c) + 4096))) * (1.0 / 4294967296.0); }
  // Distance to the nearest Voronoi cell edge (Quilez's two-pass method); own = the nearest cell,
  // across = the neighbour on the other side of that edge (integer cell coords).
  float voronoiCells(vec3 p, out vec3 own, out vec3 across) {
    vec3 i = floor(p), f = fract(p);
    vec3 r1 = vec3(0.0), c1 = vec3(0.0);
    float d1 = 9.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(x, y, z);
      vec3 r = g + cellHash(i + g) - f;
      float dd = dot(r, r);
      if (dd < d1) { d1 = dd; r1 = r; c1 = g; }
    }
    float e = 9.0;
    vec3 ga = c1;
    for (int z = -2; z <= 2; z++) for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec3 g = c1 + vec3(x, y, z);
      vec3 r = g + cellHash(i + g) - f;
      vec3 dr = r - r1;
      if (dot(dr, dr) > 1e-5) {
        float d = dot(0.5 * (r1 + r), normalize(dr));
        if (d < e) { e = d; ga = g; }
      }
    }
    own = i + c1;
    across = i + ga;
    return e;
  }
  float poolField(vec3 cell, vec3 off, float scale) { return snoise((cell + cellHash(cell)) * scale + off.zxy) + (cellHash(cell + 31.0).x - 0.5) * 0.5; }
  float crackMask(vec3 p, float freq, vec3 off) { return snoise(p * freq * 0.35 + off.yzx) * 0.5 + 0.5; }
  const float LAVA_CRACK_FREQ = ${le(un.lava.freq)}, LAVA_CRACK_CUT = ${le(un.lava.cut)}, LAVA_POOL_SCALE = ${le(un.lava.pool.scale)};
  const float LAVA_CRACK_HALF = ${le(un.lava.half)}, LAVA_CRACK_TIP = ${le(un.lava.tip)};
  const float ICE_CRACK_FREQ = ${le(un.ice.freq)}, ICE_CRACK_CUT = ${le(un.ice.cut)}, ICE_POOL_SCALE = ${le(un.ice.pool.scale)};
  const float ICE_CRACK_HALF = ${le(un.ice.half)}, ICE_CRACK_TIP = ${le(un.ice.tip)};
  const float CRACK_HERO_PX = ${le(un.heroPx)}, CRACK_FLOOR_PX = ${le(un.floorPx)};
`,JR=`
  uniform vec2 uLavaTime;
  float fbmL(vec3 p) {
    float s = 0.0, a = 0.5, n = 0.0;
    for (int i = 0; i < 3; i++) { s += a * snoise(p); n += a; p = p * 2.03 + 11.7; a *= 0.5; }
    return s / n * 0.5 + 0.5;
  }
  vec3 fbm3v(vec3 p) { return vec3(snoise(p), snoise(p + vec3(5.2, 1.3, 2.8)), snoise(p + vec3(1.7, 9.2, 4.1))) * 0.5; }
  float lavaFlow(vec3 p) {
    const float D = ${le(fl.drift)}, W = ${le(fl.warp)};
    vec3 a = p * ${le(fl.freq)} + uSeedOff.zxy;
    vec3 q = fbm3v(a + vec3(uLavaTime * D, 0.0));
    vec3 r = fbm3v(a + W * q + vec3(8.3, 2.8, 1.1) + vec3(0.0, uLavaTime.yx * D));
    return fbmL(a + W * r);
  }
`,_v=`
  ${vv}
  ${jd}
  ${_i}
  uniform int uBiome;
  uniform vec3 uA[5];
  uniform vec3 uB[5];
  uniform vec3 uC[5];
  uniform vec3 uG[3];
  uniform vec3 uSeedOff;
  uniform float uSea;
  uniform mat4 modelMatrix;
  uniform float uPoolCut;
  uniform float uCrackLift;
  in vec3 vNormalW;
  in vec3 vLocal;
  in vec3 vPosW;

  ${ZR}
  ${JR}
  vec2 worley(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    float d = 9.0, id = 0.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(x, y, z);
      vec3 r = g + hash33(i + g) - f;
      float dd = dot(r, r);
      if (dd < d) { d = dd; id = hash33(i + g + 7.7).x; }
    }
    return vec2(sqrt(d), id);
  }
  float ridge(vec3 p) { return 1.0 - abs(snoise(p)); }

  // Screen scale, set once per fragment: gPx = sphere units per screen px here, gHero = screen px
  // per hero-framing px (crack widths are fixed on the planet, floored on screen).
  float gPx = 0.01, gHero = 1.0;
  void setScreenScale(vec3 p) {
    vec3 dx = dFdx(p), dy = dFdy(p);
    gPx = max(1e-5, max(length(dx), length(dy)));
    float size = length(modelMatrix[0].xyz);
    gHero = 1.0 / (CRACK_HERO_PX * gPx * size);
  }
  float worldPx(float heroPx, float floorPx) { return max(heroPx * gHero, floorPx); }
  float plates(vec3 p, float freq, vec3 off, out vec3 own, out vec3 across) { return voronoiCells(p * freq + off, own, across) / (freq * gPx); }
  float crackHero(vec3 p, float freq, vec3 off, float cut, float halfPx, float tipPx) {
    float w = halfPx * smoothstep(cut + uCrackLift, cut + uCrackLift + 0.25, crackMask(p, freq, off));
    return w < tipPx ? 0.0 : w;
  }
  float crackPx(float hero) { return hero > 0.0 ? worldPx(hero, CRACK_FLOOR_PX) : 0.0; }
  float gLavaV = 0.5;
  // Set by surface(): this pixel shows lava's emissive molten layer, which fades at half strength.
  bool gGlow = false;

  vec3 craters(vec3 p, vec3 c, int b, float scale, float density) {
    vec2 w = worley(p * scale + uSeedOff);
    if (w.y < density) {
      float r = 0.2 + 0.22 * fract(w.y * 13.1);
      if (w.x < r * 0.72) c = uB[max(b - 1, 0)];
      else if (w.x < r) c = uA[min(b + 1, 4)];
    }
    return c;
  }

  vec3 surface(vec3 p, int b) {
    vec3 c;
    gGlow = false;
    if (uBiome == ${Tn.lush} || uBiome == ${Tn.ocean} || uBiome == ${Tn.toxic}) {
      // lush / ocean / toxic: sea and land
      float h = fbm(p * 1.6 + uSeedOff) + (fbm(p * 4.1 + uSeedOff.zxy) - 0.5) * 0.22;
      if (h < uSea) c = uA[min(b + (h > uSea - 0.04 ? 1 : 0), 4)];
      else c = uB[min(b + (h > uSea + 0.11 ? 1 : 0), 4)];
      if (uBiome == ${Tn.toxic}) {
        if (h >= uSea && worley(p * 6.0 + uSeedOff).x < 0.3) c = uC[min(b + 1, 4)]; // oxidised crusts
        if (h < uSea && ridge(p * 5.0 + uSeedOff) > 0.965) c = uB[4]; // ember veins in the slag seas
      } else {
        float lat = abs(p.y) + (fbm(p * 3.0 + uSeedOff) - 0.5) * 0.25;
        if (lat > 0.9) c = uC[b]; // polar caps
      }
    } else if (uBiome == ${Tn.ice}) {
      // ice: bright strata cut by jagged crevasses (deeper blue at the core), over open water leads
      float h = fbm(p * 2.3 + uSeedOff);
      float strata = sin((p.y * 5.0 + h * 2.4) * 3.14159);
      c = uA[min(b + 1 + (strata > 0.55 ? 1 : 0), 4)];
      vec3 own, across;
      float dpx = plates(p, ICE_CRACK_FREQ, uSeedOff.yzx, own, across);
      if (poolField(own, uSeedOff.yzx, ICE_POOL_SCALE) > uPoolCut) {
        // open dark water between the sheets, with a paler submerged-ice fringe at the shore
        bool shore = poolField(across, uSeedOff.yzx, ICE_POOL_SCALE) <= uPoolCut && dpx < worldPx(1.5, 1.5);
        c = shore ? uC[min(b, 2)] : uC[max(min(b, 2) - 1, 0)];
      } else {
        float w = crackPx(crackHero(p, ICE_CRACK_FREQ, uSeedOff.yzx, ICE_CRACK_CUT, ICE_CRACK_HALF, ICE_CRACK_TIP));
        // no crack along a shore: the water's fringe marks that edge
        if (dpx < w && poolField(across, uSeedOff.yzx, ICE_POOL_SCALE) <= uPoolCut) c = dpx < w * 0.5 ? uB[max(b - 1, 0)] : uB[min(b, 4)];
      }
    } else if (uBiome == ${Tn.desert}) {
      // desert: wind dunes and craters
      float h = fbm(p * 2.0 + uSeedOff);
      int shift = sin((p.y * 9.0 + p.x * 2.5 + h * 4.5) * 3.14159) > 0.3 ? 1 : 0;
      c = uA[min(b + shift, 4)];
      c = craters(p, c, b, 2.4, 0.3);
      c = craters(p, c, b, 5.2, 0.2);
    } else {
      // lava (layered): dark crust plates over a molten layer; a gap between plates is a crack and a
      // missing plate a pool, both showing the moving lava
      float h = fbm(p * 2.4 + uSeedOff);
      int crust = min(b, 2) + (h > 0.58 ? 1 : 0);
      c = uA[crust];
      vec3 own, across;
      float dpx = plates(p, LAVA_CRACK_FREQ, uSeedOff, own, across);
      bool pool = poolField(own, uSeedOff, LAVA_POOL_SCALE) > uPoolCut;
      bool shore = poolField(across, uSeedOff, LAVA_POOL_SCALE) <= uPoolCut;
      float w = 0.0;
      bool fissure = false;
      if (!pool) { w = crackPx(crackHero(p, LAVA_CRACK_FREQ, uSeedOff, LAVA_CRACK_CUT, LAVA_CRACK_HALF, LAVA_CRACK_TIP)); fissure = dpx < w && shore; }
      float v = gLavaV;
      const vec3 L = vec3(${fl.layer.map(le).join(", ")});
      if (pool || fissure) {
        bool deep = pool && (!shore || dpx > worldPx(2.0, 2.0));
        bool skin = v < L.x && deep; // a dark cooling skin out in an open pool
        c = skin ? uA[crust + 1] : v < L.y ? uG[0] : v < L.z ? uG[1] : uG[2];
        gGlow = !skin;
      } else if ((w > 0.0 && shore && dpx < w + 1.0) || (!shore && dpx < 1.0)) {
        c = uA[4]; // the plate's lit 1 px edge facing the lava
      }
    }
    return c;
  }
`,jR=`${_v}
  ${mv}
  void main() {
    vec3 p = normalize(vLocal);
    setScreenScale(p);
    if (uBiome == ${Tn.lava}) gLavaV = lavaFlow(p);
    int b = band(normalize(vNormalW));
    vec3 c = surface(p, b);
    bool glow = gGlow;
    vec3 f = fog(p, b, c);
    gl_FragColor = vec4(depthFade(f, vPosW, glow && f == c ? 0.5 : 1.0), 1.0);
  }
`,QR=.1,t3=`
  uniform vec3 uLight;
  uniform vec3 uCenter;
  uniform float uRadius;
  uniform mat4 uToSurface;
  out vec3 vLocal;
  out vec3 vHitW;
  out vec3 vPosW;
  out float vReach;
  void main() {
    vec3 w = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
    vec3 oc = w - uCenter;
    float R = uRadius * 1.003, b = dot(oc, uLight), disc = b * b - (dot(oc, oc) - R * R);
    if (disc < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float t = b - sqrt(disc);
    if (t <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 hit = w - uLight * t;
    vHitW = hit - uCenter;
    vPosW = hit;
    vReach = t / uRadius;
    vLocal = (uToSurface * vec4(hit, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(hit, 1.0);
  }
`,e3=`${_v}
  ${mv}
  ${gv}
  uniform float uShadowReach; // SHADOW_REACH
  in vec3 vHitW;
  in float vReach;
  void main() {
    if (fogSkyOff() || vReach < 0.0 || vReach > uShadowReach) discard;
    vec3 p = normalize(vLocal);
    setScreenScale(p);
    int b = band(normalize(vHitW));
    if (b == 0) discard;
    gl_FragColor = vec4(depthFade(fog(p, b, surface(p, b - 1)), vPosW, 1.0), 1.0);
  }
`,n3=`
  in vec4 aMass;
  out vec3 vNormalW;
  out vec3 vPosW;
  out vec3 vAnchorW;
  out float vMass;
  void main() {
    mat4 m = modelMatrix * instanceMatrix;
    vNormalW = normalize(transpose(inverse(mat3(m))) * normal);
    vec4 wp = m * vec4(position, 1.0);
    vPosW = wp.xyz;
    vAnchorW = (modelMatrix * vec4(aMass.xyz, 1.0)).xyz;
    vMass = aMass.w;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,i3=`
  ${jd}
  ${_i}
  ${xv}
  ${gv}
  uniform float uSmoke; // 1: lava smoke, which rises from the fissures and so hints at the ground's health (#74)
  uniform vec3 uRamp[4];
  uniform vec3 uCenter;
  in vec3 vNormalW;
  in vec3 vPosW;
  in vec3 vAnchorW;
  in float vMass;
  uniform float uRadius;
  // Fogged ground under the smoke's own cell, or behind it along the view ray (at a slant the two differ).
  bool smokeFogged() {
    if (fogHidesHaze(vPosW)) return true;
    vec3 d = normalize(vPosW - uEye), oc = uEye - uCenter;
    float b = dot(oc, d), disc = b * b - (dot(oc, oc) - uRadius * uRadius);
    return disc >= 0.0 && b < 0.0 && fogHidesHaze(uEye + d * (-b - sqrt(disc)));
  }
  void main() {
    if (fogSkyOff()) discard;
    if (uSmoke > 0.5 && smokeFogged()) discard; // no smoke over a fogged or changing cell (it would hint at the band from under the cloud)
    vec3 g = normalize(vNormalW), r = normalize(vPosW - uCenter), m = normalize(vPosW - vAnchorW);
    float rg = dot(r, g), mg = dot(m, g);
    if (rg < 0.0) r -= rg * g;
    if (mg < 0.0) m -= mg * g;
    vec3 n = mix((g * 0.55 + r * 0.8) / 1.35, (g * 0.1 + r * 0.3 + m * 1.1) / 1.5, vMass);
    gl_FragColor = vec4(depthFade(uRamp[band(n)], vPosW, 1.0), 1.0);
  }
`,s3=`
  ${_i}
  ${xv}
  uniform vec3 uHaze;
  uniform vec3 uLight;
  in vec3 vNormalW;
  in vec3 vPosW;
  void main() {
    vec3 n = normalize(vNormalW);
    float rim = 1.0 - abs(dot(n, normalize(uEye - vPosW)));
    if (rim < 0.72 || dot(n, uLight) < 0.3) discard;
    if (fogHidesHaze(vPosW)) discard;
    gl_FragColor = vec4(depthFade(uHaze, vPosW, 1.0), 1.0);
  }
`,r3=`
  in float aShade;
  out float vShade;
  void main() {
    vShade = aShade;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    gl_PointSize = 1.0;
  }
`,o3=`
  uniform vec3 uRamp[3];
  in float vShade;
  void main() { gl_FragColor = vec4(uRamp[int(vShade)], 1.0); }
`,Hm="void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",a3=`
  uniform sampler2D uOverlay;
  void main() {
    vec4 c = texelFetch(uOverlay, ivec2(floor(gl_FragCoord.xy)), 0);
    if (c.a < 0.5) discard;
    gl_FragColor = vec4(c.rgb, 1.0);
  }
`,l3=`
  uniform sampler2D uSource;
  uniform float uScale;
  void main() { gl_FragColor = texelFetch(uSource, ivec2(floor(gl_FragCoord.xy / uScale)), 0); }
`;Qt.enabled=!1;const Jn=n=>new re(n),ee=(n,t)=>Array.from({length:t},(e,i)=>Jn(n[Math.min(i,n.length-1)])),pl=new W(-.3,.55,.78).normalize(),ii={uLight:{value:pl.clone()},uEye:{value:new W},uDepthOn:{value:!0},uDepthStretch:{value:new $t(Kf.squeeze,Kf.shift)},uDepthTint:{value:pt.world.depth.map(n=>{const t=Jn(n.tint);return new be(t.r,t.g,t.b,n.strength)})}};function Ns(n,t,e={}){return new nn({vertexShader:yv,fragmentShader:n,uniforms:{...ii,...t},...e})}const bv=n=>Ns(YR,{uRamp:{value:ee(n,4)},uBands:{value:new W(-.15,.35,.7)},uMoonCloud:{value:ee(pt.world.cloud,4)},uMoonMist:{value:ee(pt.fog.mist,4)},uMoonTeal:{value:ee(pt.accent.teal,4)}},{vertexShader:qR});function Sv(n,t,e,i){const s=new $o(i,n,t);return s.boundingSphere=new ds(new W,e),s}const c3=new qt,h3=new yi,Vm=new W,u3=new W;function wv(n,t,e){Vm.setScalar(e),t.forEach((i,s)=>n.setMatrixAt(s,c3.compose(u3.set(i[0],i[1],i[2]),h3,Vm))),n.instanceMatrix.needsUpdate=!0}const Fl={size:8,gap:2},Co=["...RR...","..RCCR..","..RCCR..","...RR...","...MM...","...MM...","...MM...","..MMMM.."],wh=n=>Co.map(t=>[...t].reduce((e,i,s)=>i===n?e|1<<s:e,0)),d3=`
  in float aRadius;
  uniform vec2 uView;
  uniform float uSize;
  uniform float uGap;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = -mv.z;
    // the eye inside or behind the body: nothing to stand on, so the marker is clipped away
    if (dist <= aRadius) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec4 centre = projectionMatrix * mv;
    // judged at the body's near side: in front of its own body, behind any nearer one
    vec4 front = projectionMatrix * vec4(mv.xyz + normalize(-mv.xyz) * aRadius, 1.0);
    // the disc's top on screen (its projected radius, as projectedRadius in camera/pose.ts), the gap,
    // then half the marker; whole internal pixels, so the shape's cells land on pixels
    vec2 px = (centre.xy / centre.w * 0.5 + 0.5) * uView;
    px.y += aRadius * projectionMatrix[1][1] / dist * 0.5 * uView.y + uGap + uSize * 0.5;
    px = floor(px + 0.5);
    gl_Position = vec4((px / uView * 2.0 - 1.0) * front.w, front.z, front.w);
    gl_PointSize = uSize;
  }
`,f3=`
  uniform float uSize;
  uniform int uRim[${Co.length}];
  uniform int uCore[${Co.length}];
  uniform int uMast[${Co.length}];
  uniform vec3 uRimColour;
  uniform vec3 uCoreColour;
  uniform vec3 uMastColour;
  void main() {
    ivec2 cell = ivec2(floor(gl_PointCoord * uSize)); // gl_PointCoord's origin is the top-left
    int bit = 1 << cell.x;
    if ((uCore[cell.y] & bit) != 0) gl_FragColor = vec4(uCoreColour, 1.0);
    else if ((uRim[cell.y] & bit) != 0) gl_FragColor = vec4(uRimColour, 1.0);
    else if ((uMast[cell.y] & bit) != 0) gl_FragColor = vec4(uMastColour, 1.0);
    else discard;
  }
`;class p3{points;geo=new en;mat;spots=[];constructor(){this.mat=new nn({vertexShader:d3,fragmentShader:f3,depthWrite:!1,uniforms:{uView:{value:new $t(Io(180),180)},uSize:{value:Fl.size},uGap:{value:Fl.gap},uRim:{value:wh("R")},uCore:{value:wh("C")},uMast:{value:wh("M")},uRimColour:{value:Jn(pt.crew.suit[1])},uCoreColour:{value:Jn(pt.crew.glint)},uMastColour:{value:Jn(pt.crew.gear[3])}}}),this.set([]),this.points=new Yd(this.geo,this.mat),this.points.frustumCulled=!1,this.points.visible=!1}set(t){this.spots=t,this.geo.setAttribute("position",new ye(new Float32Array(t.length*3),3)),this.geo.setAttribute("aRadius",new ye(new Float32Array(t.length),1))}get count(){return this.spots.length}pose(t,e,i,s){if(this.points.visible=this.spots.length>0,!this.points.visible)return;const r=this.geo.getAttribute("position"),o=this.geo.getAttribute("aRadius");this.spots.forEach((a,l)=>{const c=e0(t,a,e);r.setXYZ(l,c.centre[0]-s[0],c.centre[1]-s[1],c.centre[2]-s[2]),o.setX(l,c.radius)}),r.needsUpdate=!0,o.needsUpdate=!0,this.mat.uniforms.uView.value.set(Io(i),i)}dispose(){this.geo.dispose(),this.mat.dispose()}}const Ht=pt.world,co=6,Xm=2*co+1,Mh=(()=>{const n=[-.55,.6,.58],t=Math.hypot(...n);return n.map(e=>e/t)})(),ml=(n,t,e)=>((n*7+t*13+e*5^n*t)&7)<3;function Li(n){const t=[];for(let e=0;e<Xm;e++){let i="";for(let s=0;s<Xm;s++){const r=(s-co)/(co+.5),o=(co-e)/(co+.5),a=r*r+o*o;if(a>1){i+=".";continue}const l=r*Mh[0]+o*Mh[1]+Math.sqrt(1-a)*Mh[2];i+=n(s,e,l>.62?2:l>.12?1:0)??"."}t.push(i)}return t}const Ci=n=>t=>n[t],gl=(n,t,e)=>ml(t,e,1)?Ci("def")(n):Ci("abc")(n),xl={a:Ht.ocean[0],b:Ht.ocean[2],c:Ht.ocean[3],d:Ht.land[1],e:Ht.land[2],f:Ht.land[3]},bs={lava:{rows:Li((n,t,e)=>(n+2*t)%6===0||(2*n-t+30)%9===0?e===2?"g":"h":Ci("abc")(e)),colours:{a:Ht.crust[1],b:Ht.crust[3],c:Ht.crust[4],g:Ht.glow[2],h:Ht.glow[1]}},toxic:{rows:Li((n,t,e)=>ml(n,t,3)?Ci("def")(e):Ci("abc")(e)),colours:{a:Ht.toxic[0],b:Ht.toxic[2],c:Ht.toxic[4],d:Ht.sludge[1],e:Ht.sludge[3],f:Ht.sludge[4]}},ash:{rows:Li((n,t,e)=>(n-7)**2+(t-7)**2<=2||(n-3)**2+(t-8)**2<=1?"d":Ci("abc")(e)),colours:{a:Ht.sand[0],b:Ht.sand[2],c:Ht.sand[3],d:Ht.sand[1]}},lush:{rows:Li((n,t,e)=>gl(e,n,t)),colours:xl},ocean:{rows:Li((n,t,e)=>ml(n,t,5)&&ml(t,n,2)?Ci("def")(e):Ci("abc")(e)),colours:{a:Ht.water[0],b:Ht.water[2],c:Ht.water[3],d:Ht.land[1],e:Ht.land[2],f:Ht.land[3]}},ice:{rows:Li((n,t,e)=>(n+t)%5===0?"d":Ci("abc")(e)),colours:{a:Ht.ice[0],b:Ht.ice[2],c:Ht.ice[4],d:Ht.crevasse[1]}}},Eh={fogged:{rows:Li((n,t,e)=>(n-4)**2+(t-4)**2<=6||(n-8)**2+(t-7)**2<=5||(n-4)**2+(t-10)**2<=3?e===0?"w":"v":gl(e,n,t)),colours:{...xl,v:Ht.cloud[1],w:Ht.cloud[0]}},misted:{rows:Li((n,t,e)=>(n*3+t*5)%11===0&&e>0?"v":gl(e,n,t)),colours:{...xl,v:Ht.cloud[3]}},clear:{rows:Li((n,t,e)=>gl(e,n,t)),colours:xl}},Ss={drone:{rows:[".....ss.....","...ssttss...","..sddddddss.",".sdveevvedss",".sdvvvvvvdss","..sddddddss.","...ssssss...","....s..s....","...m....m..."],colours:{s:pt.drone.claude.shell[1],t:pt.drone.claude.shell[3],d:pt.drone.claude.shell[2],v:pt.crew.visor[0],e:pt.accent.teal[3],m:pt.drone.claude.smoke[0]}},ship:{rows:["....hhhh....","..hhsssshh..",".hsswsswsssh",".hsswsswsssh","hssssssssssh","tttttttttttt",".mmmmmmmmmm.","..m..ff..m..",".....ff....."],colours:{h:pt.ship.hull.shell[1],s:pt.ship.hull.shell[2],w:pt.ship.hull.interior[0],t:pt.ship.hull.trim[2],m:pt.ship.hull.metal[2],f:pt.ship.hull.flame[2]}},cochange:{rows:["oo..........","oo..........","..rrHT......","..rrHTrr....","......rrrr..","........rroo","..........oo"],colours:{o:Ht.stars[1],r:Ht.stars[0],H:Ht.stars[2],T:Ht.stars[1]}},flag:{rows:[".dd.....rrr.","dddd...r...r","ddddlllr...r","dddd...r...r",".dd.....rrr."],colours:{d:pt.accent.teal[2],l:pt.accent.teal[2],r:pt.accent.teal[3]}},beacon:{rows:Co,colours:{R:pt.crew.suit[1],C:pt.crew.glint,M:pt.crew.gear[3]}},moon:{rows:["..aab..",".abbcc.","abbccc.","abbbcc.",".aabb.."],colours:{a:Ht.moonBody[0],b:Ht.moonBody[1],c:Ht.moonBody[2]}},debris:{rows:[".....rr.....","....rGGr....","rrrrrGGrrrrr","rdmdrGmrdmdl","rdmdrmmrdmdr","rrrrrmmrrrrr","....rrrr...."],colours:{r:pt.debris.outline.bright,G:pt.debris.metal[3],m:pt.debris.metal[2],d:pt.debris.metal[0],l:pt.debris.light}}};function m3(n,t,e){const i=Math.max(1,Math.round(t*e)),s=Math.max(...n.rows.map(a=>a.length)),r=document.createElement("canvas");r.width=s*i,r.height=n.rows.length*i,r.style.width=`${r.width/e}px`,r.style.height=`${r.height/e}px`,r.className="icon",r.setAttribute("aria-hidden","true");const o=r.getContext("2d");return o&&n.rows.forEach((a,l)=>[...a].forEach((c,h)=>{const u=n.colours[c];u!==void 0&&(o.fillStyle=u,o.fillRect(h*i,l*i,i,i))})),r}const qm=()=>devicePixelRatio||1,g3=[{title:"planets",icons:[{icon:bs.lush},{icon:Ss.moon}],text:"The star is the repository. Each top-level folder is a planet and each file a settlement on it; bigger planets hold more code. Moons are test files."},{title:"health, worst to best",icons:[{icon:bs.lava,caption:"lava"},{icon:bs.toxic,caption:"toxic"},{icon:bs.ash,caption:"desert"},{icon:bs.lush,caption:"lush"},{icon:bs.ocean,caption:"ocean"},{icon:bs.ice,caption:"ice"}],text:"A planet's look is its code health, from how many debt markers (TODO, FIXME, HACK, XXX) it has per 1,000 lines. Lush, ocean and ice all mean healthy."},{title:"fog of war",icons:[{icon:Eh.fogged,caption:"unseen"},{icon:Eh.misted,caption:"read"},{icon:Eh.clear,caption:"clear"}],text:"Cloud covers code an agent, a teammate or an unknown author changed that you haven't reviewed. Read a file's diff in the review panel and its cloud thins to mist. Clear means understood."},{title:"drones",icons:[{icon:Ss.drone}],text:"Each drone is one AI agent session, circling the planet that holds most of the files it edited. Click one to see the files it edited and when."},{title:"the crew",icons:[{icon:Ss.ship}],text:"The people who committed lately ride in the ship; the captain in the gold cap is you. Click a porthole to see what they touched."},{title:"co-change",icons:[{icon:Ss.cochange},{icon:Ss.flag}],text:"Focus a planet to see starlight lines to files that usually change with it. A teal flag marks a file whose usual partner changed lately without it."},{title:"debris",icons:[{icon:Ss.debris}],text:"Stale work drifts round the planet it touches as satellite junk: an abandoned branch, a merged branch never deleted, an agent's orphaned branch, each its own shape. Older pieces weather, then break apart. Click one for its branch, age and the command to clean it up, which you run yourself."},{title:"beacons",icons:[{icon:Ss.beacon}],text:"A note from the captain's log, left on a file when you chart it."}],x3="Click a planet or press [ ] to focus one · drag to look · W A S D to fly · R F up and down · wheel to zoom · H for home · Esc for free flight · the files button opens the directory view · the gear, or O, opens the accessibility settings (font, text size, contrast, motion).",Mv=()=>({root:It("help-panel"),toggles:[It("help-toggle")],titleId:"help-panel-title"});class Ev{constructor(t){this.parts=t,this.root=t.root,this.toggles=[...t.toggles];for(const e of this.toggles)this.bind(e);this.root.addEventListener("keydown",e=>{e.key==="Escape"&&(e.preventDefault(),e.stopPropagation(),this.close())})}parts;root;toggles;built=0;replayFn=null;release=()=>{};set replay(t){this.replayFn=t,this.built=0,this.isOpen&&this.build()}addToggle(t){this.toggles.push(t),this.bind(t)}get isOpen(){return!this.root.hidden}scale(t,e){for(const i of this.parts.toggles)i.dataset.px=String(t/e),Mo(i,e)}open(){this.build(),this.root.hidden=!1;for(const t of this.toggles)t.setAttribute("aria-expanded","true");this.root.querySelector('[data-key="close"]')?.focus({preventScroll:!0})}close(){if(!this.root.hidden){this.root.hidden=!0;for(const t of this.toggles)t.setAttribute("aria-expanded","false");this.release()}}rescale(){for(const i of this.toggles)Mo(i);if(this.built===0||this.built===qm())return;const t=document.activeElement,e=t instanceof HTMLElement&&this.root.contains(t)?t.dataset.key??"":null;this.built=0,this.build(),e!==null&&(this.root.querySelector(`[data-key="${CSS.escape(e)}"]`)??this.root).focus({preventScroll:!0})}bind(t){t.setAttribute("aria-controls",this.root.id),t.setAttribute("aria-expanded",String(this.isOpen)),t.addEventListener("click",()=>this.root.hidden?this.open():this.close()),Mo(t)}button(t,e,i,s){const r=document.createElement("button");return r.type="button",r.className="bitmap-host",r.dataset.text=e,r.dataset.px="2",r.dataset.key=t,r.textContent=i,r.addEventListener("click",s),r}build(){const t=qm();if(this.built===t)return;this.built=t;const e=document.createElement("div");e.className="top";const i=document.createElement("h2");i.id=this.parts.titleId,i.className="bitmap-host",i.dataset.text="how to read the map",i.dataset.px="2",i.textContent="How to read the map";const s=document.createElement("div");s.className="actions";const r=this.replayFn;r&&s.append(this.button("replay","replay the tour","Replay the tour",()=>{this.close(),r()})),s.append(this.button("close","close","Close the legend",()=>this.close())),e.append(i,s);const o=document.createElement("dl");for(const l of g3){const c=document.createElement("dt"),h=document.createElement("div");h.className="pics";for(const{icon:p,caption:v}of l.icons){const m=document.createElement("span");if(m.className="pic",m.append(m3(p,2,t)),v){const g=document.createElement("span");g.className="cap",g.textContent=v,m.append(g)}h.append(m)}const u=document.createElement("span");u.className="bitmap-host name",u.dataset.text=l.title,u.dataset.px="2",u.textContent=l.title,c.append(u,h);const d=document.createElement("dd");d.textContent=l.text;const f=document.createElement("div");f.className="entry",f.append(c,d),o.append(f)}const a=document.createElement("p");a.className="how",a.textContent=x3,this.root.replaceChildren(e,o,a),rl(this.root)}}const xr=vi("clickOnly"),v3={previous:"‹ planet",next:"planet ›",home:"home",release:"free flight"},y3={up:"rise",forward:"forward",down:"fall",left:"left",back:"back",right:"right"},_3=["up","forward","down","left","back","right"],Ym=new Set([" ","Enter"]),b3=250,or=(n,t,e,i)=>n.dispatchEvent(new KeyboardEvent(t,{key:e,code:i,bubbles:!0,cancelable:!0}));function Km(n,t){const e=document.createElement("button");return e.type="button",e.textContent=n,e.setAttribute("aria-label",t),e}function S3(n){const t=It("click-bar");t.setAttribute("role","group"),t.setAttribute("aria-label","Map controls: a button for every key");const e=document.createElement("div");e.className="actions";for(const s of["previous","next","home","release"]){const r=kd.find(l=>l.action===s);if(!r)continue;const o=Km(v3[s],r.does),a=r.values[0];o.addEventListener("click",()=>{or(n,"keydown",a,""),or(n,"keyup",a,"")}),e.append(o)}const i=document.createElement("div");i.className="fly";for(const s of _3){const r=Nd.find(h=>h.fly===s);if(!r)continue;const o=Km(y3[s],r.does),a=r.codes[0];let l=!1;o.addEventListener("mousedown",h=>h.preventDefault());const c=()=>{l&&(l=!1,or(n,"keyup","",a))};o.addEventListener("pointerdown",h=>{h.button===0&&(h.preventDefault(),l=!0,o.setPointerCapture(h.pointerId),or(n,"keydown","",a))}),o.addEventListener("pointerup",c),o.addEventListener("pointercancel",c),o.addEventListener("lostpointercapture",c),o.addEventListener("keydown",h=>{!Ym.has(h.key)||h.altKey||h.ctrlKey||h.metaKey||(h.preventDefault(),!l&&(l=!0,or(n,"keydown","",a)))}),o.addEventListener("keyup",h=>{Ym.has(h.key)&&(h.preventDefault(),c())}),o.addEventListener("blur",c),o.addEventListener("click",h=>{h.detail!==0||l||(l=!0,or(n,"keydown","",a),setTimeout(c,b3))}),i.append(o)}t.replaceChildren(e,i)}let Ah=null;Sd({order:3,build(n){const t=Ut("fieldset");t.append(Ut("legend",void 0,"Controls"));const e=mr(t,"Click-only mode","A button in the HUD for every key on the map (the next and previous planet, home, free flight, and flying), and no hints that need a keyboard.");return e.addEventListener("change",()=>n(xr.set(e.checked),"click-only mode")),e.checked=xr.get(),Ah=e,t},sync:()=>{Ah&&(Ah.checked=xr.get())},reset:()=>[xr.set(!1)]});const ws=n=>n.slice(0,7);function w3(n,t){return n.baseline!==null?"set":t?null:!n.charted&&n.files.some(e=>e.state==="fogged")?"offer":null}function Th(n,t,e=!1){const i=t.files.find(r=>r.fileId===n.fileId);return!i||(i.state==="fogged"?i.since:null)!==n.since&&!(e&&i.state!=="fogged")?"stale":t.head===n.at?"current":"newer"}const M3=n=>n.since!==null&&!n.truncated&&n.sections.length>0&&n.sections.every(t=>!t.binary&&t.hunks.length>0),E3=n=>`'${n.replace(/'/g,"'\\''")}'`;function A3(n){if(n.base===null)return null;const t=[...new Set(n.sections.flatMap(e=>e.oldPath?[e.path,e.oldPath]:[e.path]))];return`git --literal-pathspecs diff -M ${n.base} ${n.at} -- ${t.map(E3).join(" ")}`}function T3(n){const t=[];n.since!==null&&n.sections.length===0&&t.push("git shows no text change for this file in the range. It's fogged because its history couldn't be followed for certain.");for(const e of n.sections)e.binary?t.push(`${e.path} is binary: Commet can't show its change. Check it elsewhere before you chart it.`):e.status==="mode"&&t.push(`${e.path}: only its mode changed.`);return n.truncated&&t.push(`This diff is too long to show in full: the first ${n.shownLines} lines are here. Chart covers the whole change, not only what's shown.`),t}const C3=n=>n.startsWith("+")?"add":n.startsWith("-")?"del":n.startsWith(" ")?"ctx":"meta";function R3(n){return n.status==="renamed"?`renamed ${n.oldPath??"?"} → ${n.path}`:`${n.status} ${n.path}`}const I3=n=>[n.head,n.baseline??"",String(n.charted),n.files.map(t=>`${t.fileId}:${t.state}:${t.since??""}:${t.reasons.join("+")}`).join(","),n.planets.map(t=>`${t.dirId}:${t.fogged}/${t.haze}/${t.clear}/${t.total}`).join(","),`${n.star.fogged}/${n.star.haze}/${n.star.clear}/${n.star.total}`,[...n.mastery.planets,n.mastery.star].map(t=>`${t.weight}/${t.clearWeight}:${t.start.map(e=>e.fileId).join("+")}`).join(",")].join("|"),Zm="the star: root files and unmatched tests",za=200,ar=n=>n instanceof ge?n.title:"something went wrong";class L3{constructor(t){this.host=t,this.root.addEventListener("keydown",e=>{e.key==="Escape"&&(e.preventDefault(),this.open?this.back():this.close())}),Yo(()=>this.render())}host;root=It("panel");px=2;dpr=1;fog=null;fogSeen="";home={id:null,name:Zm};files=[];shown=za;listStale=!1;open=null;note="";busy=!1;dismissed=!1;closed=!1;unavailable=!1;listGen=0;diffGen=0;told=null;seenWrite=null;drafts=new Map;scale(t,e){t===this.px&&e===this.dpr||(this.px=t,this.dpr=e,this.render())}setFog(t){const e=t===null?"":I3(t);if(!(t!==null&&this.fog!==null&&e===this.fogSeen)){if(this.fog=t,this.fogSeen=e,t!==null&&this.drafts.size>0){const i=new Set(t.files.map(s=>s.fileId));for(const s of this.drafts.keys())i.has(s)||this.drafts.delete(s)}this.unavailable=t===null,t===null&&(this.open=null,this.diffGen++),this.open&&t&&Th(this.open.view,t,this.open.seen)==="stale"&&(this.note="This file's unseen range changed, so this diff is out of date. Reload it to chart."),this.open?this.listStale=!0:this.loadList(),this.render()}}select(t,e){const i=t===null?Zm:e??t;if(t===this.home.id&&!this.closed){i!==this.home.name&&(this.home={id:t,name:i},this.render());return}t!==this.home.id&&this.drafts.clear(),this.home={id:t,name:i},this.open=null,this.diffGen++,this.closed=!1,this.note="",this.files=[],this.shown=za,this.loadList(),this.render()}close(){this.closed=!0,this.render(),this.host.release()}back(){this.open=null,this.note="",this.diffGen++,this.listStale&&this.loadList(),this.render()}async refetchFog(){try{const t=this.host.fogTicket(),e=await this.host.client.fog();return this.host.applyFog(e,t),e}catch(t){return this.note=ar(t),this.render(),null}}async loadList(t=!0){const e=this.fog;if(!e||this.closed)return;this.listStale=!1;const i=++this.listGen;try{const s=await this.host.client.unseen(this.home.id,e.head);if(i!==this.listGen)return;if(s.ok)this.files=s.files;else if(s.head!==void 0){t&&await this.refetchFog();return}else this.files=[],this.note="This planet is no longer in the layout."}catch(s){i===this.listGen&&(this.note=ar(s))}this.open||this.render()}async openDiff(t,e=!0){const i=this.fog;if(!i)return;const s=++this.diffGen;this.note=`loading the diff of ${t.path}…`,this.render();try{const r=await this.host.client.diff(t.fileId,i.head);if(s!==this.diffGen)return;if(r.ok){const o={file:t,view:r,pre:this.lines(r,t.path),log:this.logField(t.fileId),seen:!1};this.open=o,this.note="",this.render("chart"),this.host.announce(`showing the unseen diff of ${t.path}`),M3(r)&&this.markSeen(o);return}if(r.head!==void 0)return this.note="The repository moved on; reloading.",await this.refetchFog()&&e&&s===this.diffGen?this.openDiff(t,!1):void 0;this.note=`${t.path} is no longer in the repository at this head.`}catch(r){s===this.diffGen&&(this.note=ar(r))}this.render()}async write(t,e,i=()=>{}){if(this.busy)return"failed";this.busy=!0,this.root.setAttribute("aria-busy","true");try{const s=this.host.fogTicket(),r=await this.host.client.chart(t);if(r.ok)return this.note="",i(),this.host.applyFog(r.fog,s)||await this.refetchFog(),this.host.announce(e),"ok";if(r.head!==void 0)return this.note="Nothing was charted: the repository moved past the head you were looking at. The view reloaded; look again.",await this.refetchFog(),"unknown-head";this.note=`Nothing was charted: ${r.error}.`}catch(s){this.note=`Nothing was charted: ${ar(s)}`}finally{this.busy=!1,this.root.setAttribute("aria-busy","false")}return"failed"}markSeen(t){t.seen=!0;const e=s=>{t.seen=!1,this.open===t&&(this.note=`Opening it didn't mark ${t.file.path} seen: ${s}. Chart still can.`,this.render())},i=(async()=>{try{const s=this.host.fogTicket(),r=await this.host.client.chart({kind:"chart",fileId:t.view.fileId,at:t.view.at});if(r.ok){this.host.applyFog(r.fog,s)||await this.refetchFog();return}r.head!==void 0?(t.seen=!1,await this.refetchFog()):e(r.error)}catch(s){e(ar(s))}})();this.seenWrite=i,i.finally(()=>{this.seenWrite===i&&(this.seenWrite=null)})}async chart(){const t=this.open;if(!t||!this.fog||(this.seenWrite&&await this.seenWrite,!this.fog||Th(t.view,this.fog,t.seen)==="stale"))return;const e=t.log.value,i=jy(e),s=i===""?null:hd(i);if(s){this.note=`Nothing was charted: ${s}.`,this.render("note");return}let r=!1;const o=()=>{this.open===t&&(this.open=null,r=!0)},a=await this.write({kind:"chart",fileId:t.view.fileId,at:t.view.at},`charted ${t.file.path}`,()=>{o(),this.files=this.files.filter(c=>c.fileId!==t.view.fileId)});a==="unknown-head"&&o(),a==="ok"&&this.loadList(),this.render(r?"list":void 0);const l=t.file.fileId;a==="ok"&&(i===""||await this.leaveBeacon(t,i))&&(this.drafts.get(l)??"")===e&&this.drafts.delete(l)}async leaveBeacon(t,e){const i=this.diffGen,s=this.host.beaconTicket();let r;try{const o=await this.host.client.beacon({fileId:t.view.fileId,at:t.view.at,text:e});if(o.ok)return this.host.applyBeacons(o.beacons,s),this.host.announce(`charted ${t.file.path} and left a beacon: ${e}`),!0;r=`Charted, but the beacon was not left: ${o.head!==void 0?"the repository moved on":o.error}.`}catch(o){r=`Charted, but the beacon was not left: ${ar(o)}`}return this.host.announce(r),i!==this.diffGen||(this.note=r,this.render()),!1}logField(t){const e=document.createElement("input");return e.type="text",e.value=this.drafts.get(t)??"",e.addEventListener("input",()=>{e.value===""?this.drafts.delete(t):this.drafts.set(t,e.value)}),e.dataset.key="note",e.autocomplete="off",e.placeholder="what did you learn? (optional)",e.setAttribute("aria-label",`Captain's log: an optional one-line note on what you learned, at most ${Vh} characters, shown as a beacon on the planet when you chart`),e.addEventListener("keydown",i=>{i.key!=="Enter"||i.isComposing||i.keyCode===229||(i.preventDefault(),this.chart())}),e}bitmap(t,e=Kt.ink,i=!1){return Ql(t,this.px,this.dpr,e,i)}labelled(t,e,i,s=Kt.ink){if(e===i&&zr())return t.append(this.bitmap(e,s,!0)),t;const r=document.createElement("span");return r.className="sr",r.textContent=i,t.append(this.bitmap(e,s),r),t}button(t,e,i,s,r=!1){const o=this.labelled(document.createElement("button"),e,i,r?Kt.dim:Kt.ink);return o.type="button",o.dataset.key=t,o.disabled=r,o.addEventListener("click",s),o}heading(t,e){return this.labelled(document.createElement(e),t,t)}text(t,e="note"){const i=document.createElement("p");return i.className=e,i.textContent=t,i}baselineBox(t){const e=w3(t,this.dismissed);if(e===null)return null;const i=document.createElement("div");i.className="baseline";const s=ws(t.head);if(e==="offer")i.append(this.text(`Nothing is charted yet, so everything agents, teammates or unknown authors changed is fogged. You can chart everything up to ${s} as your baseline, and undo it later.`),this.button("baseline",`chart everything up to ${s} as my baseline`,`Chart everything up to ${s} as my baseline`,()=>{this.write({kind:"baseline",at:t.head},`baseline set at ${s}`).then(()=>this.render("undo"))}),this.button("dismiss","not now","Not now: keep everything fogged",()=>{this.dismissed=!0,this.render()}));else{const r=ws(t.baseline);i.append(this.bitmap(`baseline at ${r}`,Kt.dim),this.button("undo","undo baseline",`Undo the baseline at ${r}`,()=>{this.write({kind:"baseline-undo",at:t.head},"baseline undone").then(()=>this.render("baseline"))}))}return i}startBox(t){const e=iu(t,this.home.id);if(e.length===0||!this.host.openStart)return null;const i=document.createElement("div");return i.className="start",i.dataset.tour="start-here",i.setAttribute("role","group"),i.setAttribute("aria-label","Start here: the heaviest files not yet understood, in order"),i.append(this.bitmap("start here (heaviest not yet understood)",Kt.dim)),e.forEach((s,r)=>{const o=document.createElement("div"),a=s.state==="haze"?"misted":"fogged";o.append(this.button(`start:${s.fileId}`,`${r+1}. ${s.path}`,`Start here, ${r+1} of ${e.length}: ${s.path}, ${a}, weight ${s.weight}. Focus it on the map.`,()=>this.host.openStart?.(s,this.home.id)),this.text(`${a} · weight ${s.weight}`,"note dim")),i.append(o)}),i}listBox(){const t=document.createElement("div"),e=this.files.length;t.append(this.bitmap(e===0?"nothing unseen here":`${e} unseen ${e===1?"file":"files"}`,Kt.dim));const i=document.createElement("ul");for(const r of this.files.slice(0,this.shown)){const o=document.createElement("li");o.append(this.button(`file:${r.fileId}`,r.path,`${r.path}, unseen since ${ws(r.since)}: ${r.reasons.join(", ")}. Show its diff.`,()=>{this.openDiff(r)}),this.text(r.reasons.join(" · "),"note dim")),i.append(o)}t.append(i);const s=e-this.shown;return s>0&&t.append(this.button("more",`show ${Math.min(s,za)} more (${s} not listed)`,`Show more unseen files: ${s} not listed yet`,()=>{this.shown+=za,this.render("more")})),t}lines(t,e){const i=document.createElement("pre");i.className="diff",i.tabIndex=0,i.setAttribute("aria-label",`unseen diff of ${e}`);const s=(r,o)=>{const a=document.createElement("span");a.className=o,a.textContent=`${r}
`,i.append(a)};for(const r of t.sections){s(R3(r),"sec");for(const o of r.hunks){s(o.header,"meta");for(const a of o.lines)s(a,C3(a))}}return i}diffBox(t,e){const i=t.view,s=document.createElement("div");s.className="review";const r=Th(i,e,t.seen);s.append(this.heading(t.file.path,"h3")),s.append(this.text(i.since===null?"Nothing here is unseen any more.":`Unseen since ${ws(i.since)}, shown up to ${ws(i.at)}.`,"note dim"));const o=e.files.find(d=>d.fileId===i.fileId)?.state;t.seen&&o==="haze"&&s.append(this.text("Read: opening this diff charted it, so it is misted now (read, not yet understood).","note dim"));for(const d of T3(i))s.append(this.text(d));const a=i.truncated?A3(i):null;if(a){const d=document.createElement("code");d.className="cmd",d.textContent=a,s.append(d,this.button("copy","copy command","Copy the git diff command",()=>{navigator.clipboard?.writeText(a).then(()=>this.host.announce("command copied"),()=>this.host.announce("copy failed: select the command instead"))}))}if(r==="newer"&&s.append(this.text(`Newer commits arrived. Chart covers what this diff shows, up to ${ws(i.at)}; anything newer stays fogged.`)),i.since!==null){const d=document.createElement("div");d.className="log",d.append(this.bitmap("captain's log",Kt.dim),t.log),s.append(d)}const l=document.createElement("div");l.className="actions";const c=r==="stale";i.since!==null&&l.append(this.button("chart",c?"chart (reload first)":"chart",c?"Chart: reload the diff first":`Chart ${t.file.path}: mark this change reviewed, up to ${ws(i.at)}`,()=>{this.chart()},c)),c&&l.append(this.button("reload","reload diff","Reload the diff",()=>{this.openDiff(t.file)}));const h=this.host.connections;h&&l.append(this.button("connections","connections",`Connections of ${t.file.path}: what it imports, what imports it and what changes with it`,()=>h({fileId:t.file.fileId,path:t.file.path}))),this.host.startMission&&l.append(this.missionButton({fileId:t.file.fileId,path:t.file.path}));const u=this.host.startChain;return u&&l.append(this.button("chain","trace a chain from here",`Trace a call chain from ${t.file.path}: find where its flow goes next, hop by hop`,()=>u({fileId:t.file.fileId,path:t.file.path}))),l.append(this.button("back","back","Back to the list of unseen files",()=>this.back())),s.append(l,t.pre),s}missionButton(t){const e=this.home.id;return t?this.button("mission-file","start mission on this file",`Start a mission: a quiz on ${t.path}`,()=>this.host.startMission?.(e,t)):this.button("mission","start mission",`Start a mission on ${this.home.name}: a quiz on its foggiest file`,()=>this.host.startMission?.(e,null))}render(t){const e=this.closed?null:this.open?.file.fileId??null;e!==this.told&&(this.told=e,this.host.focusFile?.(e));const i=this.fog;if(this.root.hidden=this.closed||i===null&&!this.unavailable,this.root.hidden)return;if(!i){this.root.replaceChildren(this.heading(this.home.name,"h2"),this.text("The fog view isn't available, so nothing can be reviewed or charted right now. Everything counts as fogged until it loads."));return}this.root.setAttribute("aria-busy",String(this.busy));const s=document.activeElement instanceof HTMLElement&&document.activeElement.closest("#panel")?document.activeElement:null,r=this.open?.pre,o=r?.isConnected?{pre:r,top:r.scrollTop,left:r.scrollLeft}:null,a=document.createElement("div");a.className="top";const l=this.host.startMission&&!this.open&&iu(i,this.home.id).length>0;a.append(this.heading(this.home.name,"h2"),...l?[this.missionButton(null)]:[],...this.host.startDrill&&!this.open?[this.button("drill","incident drill","Start an incident drill: find a planted bug from its symptom",()=>this.host.startDrill?.())]:[],this.button("close","close","Close the review panel",()=>this.close()));const c=[a],h=this.open?null:this.startBox(i);h&&c.push(h);const u=this.baselineBox(i);u&&c.push(u),c.push(this.open?this.diffBox(this.open,i):this.listBox()),this.note&&c.push(this.text(this.note)),this.root.replaceChildren(...c),o&&(o.pre.scrollTop=o.top,o.pre.scrollLeft=o.left);const d=t??(s===null?void 0:s===this.open?.pre?"pre":s.dataset.key??"");if(d===void 0)return;const f=v=>this.root.querySelector(`[data-key="${CSS.escape(v)}"]:not(:disabled)`);(d==="pre"&&this.open?this.open.pre:(d?f(d):null)??this.root.querySelector("li button")??f("close"))?.focus({preventScroll:!0})}}function Ch(n,t=n.mode){return n.mode==="debrief"?`Debrief: ${n.title}`:t==="change"?`Mission: chart what changed in ${n.path}`:`Mission: chart ${n.path}`}const Jm=n=>`Your agent is writing questions about ${n.mode==="debrief"?"what this session changed":n.path}. This takes about 30 seconds.`,jm=n=>n.length===0?"Fog cleared.":`Fog cleared over ${n.length<=3?n.join(", "):`${n.slice(0,3).join(", ")} and ${n.length-3} more`}`,Qm="Not cleared yet. To clear a file, answer a hard question and a find-the-line question right. Retry for fresh questions.",P3="Clears with a hard question and a find-the-line question answered right, in 3 to 5 questions.",D3=["","easy","medium","hard"],N3="The repository changed before the mission started. The map has been updated; start it again.",tg="The repo changed during the quiz, so nothing was cleared. Start the mission again on the new version.",k3={secret:"This file looks like it holds a secret, so it is never sent to an agent.",excluded:"The scan leaves this file out (generated, vendored, binary or a link), so it is never sent to an agent.","too-large":"This file is too large to send to an agent (over 64 KiB or 1,500 lines).",empty:"This file is empty (or only blank lines), so there is nothing to ask about."};function F3(n){if(n.ok)return null;switch(n.error){case"unknown-head":return{text:N3,next:"",retry:!0};case"unavailable":{const t=ls(n.reason);return{text:t.text,next:t.next,retry:n.reason!=="unasked"&&n.reason!=="declined"&&n.reason!=="not-sendable"}}case"not-sendable":return{text:k3[n.why],next:"Pick another file, or review its diff instead.",retry:!1};case"not-found":return{text:"That file or session is no longer in the repository at this head.",next:"Pick another one.",retry:!1};case"no-change":return{text:"Nothing changed in this file since you last cleared it.",next:"",retry:!1};case"no-questions":return{text:"Every question about this version was flagged as wrong.",next:"Retry to ask your agent for fresh ones.",retry:!0};case"not-recorded":return{text:`This demo has recorded questions for a few files only: ${n.files.join(", ")}.`,next:"Open one in the review panel and start a mission on that file.",retry:!1}}}function O3(n,t,e){const i=e.filter(Boolean).length;return`question ${n} of up to ${t}: ${i} right, ${e.length-i} wrong`}const jt=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i},eo=n=>n instanceof ge?n.title:"something went wrong",eg=20,Ol=400,ng=n=>n.length>Ol?`${n.slice(0,Ol)}…`:n;class Qd{constructor(t,e){this.host=t,this.root=e??Qd.element(),this.root.setAttribute("role","dialog"),this.root.setAttribute("aria-modal","true"),this.root.setAttribute("aria-labelledby","mission-title"),this.root.addEventListener("keydown",i=>{const s=i;if(s.key==="Escape"){i.preventDefault(),this.close();return}if(s.key!=="Tab")return;const r=[...this.root.querySelectorAll('button:not(:disabled), [tabindex="0"]')];if(r.length===0)return;i.preventDefault();const o=r.indexOf(document.activeElement),a=s.shiftKey?o<=0?r.length-1:o-1:o<0||o>=r.length-1?0:o+1;r[a].focus({preventScroll:!0})})}host;root;target=null;run=null;screen={kind:"loading"};gen=0;busyGen=-1;get busy(){return this.busyGen===this.gen}opener=null;openerAt=null;lines=new Map;active=new Map;static element(){const t=document.getElementById("mission");if(t)return t;const e=document.createElement("aside");return e.id="mission",e.hidden=!0,e.setAttribute("aria-label","Mission: a quiz on what you have read"),document.body.append(e),e}get element(){return this.root}get open(){return!this.root.hidden}async start(t){const e=++this.gen;if(this.root.setAttribute("aria-busy","false"),!this.open){const o=document.activeElement;this.opener=o instanceof HTMLElement&&!this.root.contains(o)?o:null;const a=this.opener?.closest?.("[id]")?.id,l=this.opener?.dataset.key;this.openerAt=a&&l?{panel:a,key:l}:null}this.target=t,this.run=null,this.lines=new Map,this.active=new Map,this.root.hidden=!1;const i=this.host.quiz;if(!i)return this.show({kind:"problem",text:"Missions need `commet open`: this view has no repository to quiz on.",next:"",retry:!1});this.show({kind:"loading"}),this.host.announce(`${Ch(t)}. ${Jm(t)}`);let s;try{s=await this.host.ensureConsent()}catch(o){if(s=!1,e===this.gen)return this.show({kind:"problem",text:`The agent's status couldn't be read: ${eo(o)}`,next:"Try again.",retry:!0})}if(e!==this.gen)return;if(!s){const o=ls("unasked");return this.show({kind:"problem",text:o.text,next:o.next,retry:!0})}const r=this.host.head();if(r===null)return this.show({kind:"problem",text:"The map hasn't loaded yet.",next:"Try again in a moment.",retry:!0});try{const o=await i.start(t.mode==="debrief"?{mode:"debrief",at:r,session:t.session}:{mode:t.mode,at:r,fileId:t.fileId});if(e!==this.gen)return;const a=F3(o);if(!o.ok)return o.error==="unknown-head"&&await this.host.refreshFog(),e!==this.gen?void 0:this.show({kind:"problem",...a});this.run={quizId:o.quizId,mode:o.mode,at:o.at,files:o.files,recorded:o.recorded===!0,marks:[]},this.host.announce(`${Ch(t,o.mode)}. Question 1: ${o.question.prompt}`),this.show({kind:"question",q:o.question,feedback:null})}catch(o){e===this.gen&&this.show({kind:"problem",text:`The mission couldn't start: ${eo(o)}`,next:"Try again.",retry:!0})}}close(){if(!this.open)return;this.gen++,this.root.setAttribute("aria-busy","false"),this.root.hidden=!0,this.root.replaceChildren(),this.run=null,this.target=null;const t=this.openerAt,e=this.opener?.isConnected?this.opener:t?document.getElementById(t.panel)?.querySelector(`[data-key="${CSS.escape(t.key)}"]`)??null:null;this.opener=null,this.openerAt=null,e?e.focus({preventScroll:!0}):this.host.release()}async answer(t,e){const i=this.run,s=this.host.quiz;if(!i||!s||this.busy)return;const r=this.gen;this.busyGen=r,this.root.setAttribute("aria-busy","true");try{const o=await s.answer({quizId:i.quizId,questionId:t.questionId,...e});if(r!==this.gen)return;if(!o.ok)return o.error==="unknown-head"?(await this.host.refreshFog(),r!==this.gen?void 0:(this.host.announce(tg),this.show({kind:"problem",text:tg,next:"",retry:!0}))):this.show({kind:"problem",text:"This mission has ended on the server (it may have restarted).",next:"Start it again.",retry:!0});if(i.marks.push(o.correct),o.done?.passed&&(await this.host.refreshFog(),r!==this.gen))return;this.host.announce(`${o.correct?"Right.":"Not quite."} ${o.explanation}`),this.show({kind:"question",q:t,feedback:{r:o,q:t}})}catch(o){r===this.gen&&this.show({kind:"problem",text:`The answer wasn't sent: ${eo(o)}`,next:"Start the mission again.",retry:!0})}finally{this.busyGen===r&&(this.busyGen=-1,this.root.setAttribute("aria-busy","false"))}}async flag(t,e=!1){const i=this.run,s=this.host.quiz;if(!i||!s||this.busy)return;const r=this.gen;this.busyGen=r;try{const o=await s.flag({quizId:i.quizId,questionId:t.questionId});if(r!==this.gen)return;if(!o.ok)return this.show({kind:"problem",text:"This mission has ended on the server (it may have restarted).",next:"Start it again.",retry:!0});e&&i.marks.pop(),this.host.announce("Question discarded; it won't count."),o.next?this.show({kind:"question",q:o.next,feedback:null}):this.show({kind:"done",done:o.done})}catch(o){r===this.gen&&this.show({kind:"problem",text:`The flag wasn't sent: ${eo(o)}`,next:"Start the mission again.",retry:!0})}finally{this.busyGen===r&&(this.busyGen=-1)}}continue(t){if(t.r.next)return this.host.announce(`Question ${t.r.next.index}: ${t.r.next.prompt}`),this.show({kind:"question",q:t.r.next,feedback:null});const e=t.r.done;this.host.announce(e.passed?jm(this.paths(e.cleared)):Qm),this.show({kind:"done",done:e})}paths(t){return t.map(e=>this.run?.files.find(i=>i.fileId===e)?.path??e)}show(t){this.screen=t,this.render()}button(t,e,i,s){const r=jt("button",e);return r.type="button",r.dataset.key=t,s&&r.setAttribute("aria-label",s),r.addEventListener("click",i),r}header(){const t=jt("div",void 0,"top"),e=this.target,i=jt("h2",Ch(e,this.run?.mode));return i.id="mission-title",t.append(i),this.run?.recorded&&t.append(jt("span","recorded","tag")),t.append(this.button("close","end mission",()=>this.close(),"End the mission and close it")),t}dots(t,e){const i=this.run?.marks??[],s=jt("div",void 0,"dots");s.setAttribute("role","img"),s.setAttribute("aria-label",O3(t,e,i));for(let r=0;r<e;r++){const o=i[r],a=jt("span",o===void 0?r===i.length?"○":"·":o?"■":"×",`dot${o===void 0?"":o?" right":" wrong"}`);a.setAttribute("aria-hidden","true"),s.append(a)}return s}citeBlock(t){const e=jt("div",void 0,"cite");e.append(jt("p",t.startLine===t.endLine?`${t.path}, line ${t.startLine}`:`${t.path}, lines ${t.startLine}–${t.endLine}`,"note dim"));const i=jt("pre",void 0,"lines");i.tabIndex=0,i.setAttribute("aria-label",`the cited lines of ${t.path}`);const s=String(t.endLine).length;return t.lines.forEach((r,o)=>i.append(jt("span",`${String(t.startLine+o).padStart(s)}  ${ng(r)}
`))),e.append(i),e}fileView(t,e){const i=jt("div",void 0,"point"),s=this.run?.files.find(c=>c.fileId===e)?.path??e;i.append(jt("p",`Pick the line in ${s} that answers it: click it, or use the arrow keys and Enter.`,"note dim"));const r=jt("div",void 0,"file");r.tabIndex=0,r.dataset.key="file",r.setAttribute("role","listbox"),r.setAttribute("aria-label",`${s}, one line per option`),i.append(r);let o=this.lines.get(e);if(!o&&this.run&&this.host.quiz){const c=this.run;o=this.host.quiz.file(e,c.at).then(h=>h.ok?h.lines:h.error==="not-sendable"?"This file can't be shown.":"This file is no longer at this head.",h=>`The file couldn't be loaded: ${eo(h)}`),this.lines.set(e,o)}const a=this.gen,l=this.screen;return r.append(jt("p","loading the file…","note dim")),o?.then(c=>{if(!(a!==this.gen||this.screen!==l)){if(typeof c=="string"){r.replaceChildren(jt("p",c,"note"));return}this.fillLines(r,t,e,c)}}),i}fillLines(t,e,i,s){const r=String(s.length).length,o=[],a=c=>{this.answer(e,{line:c})};s.forEach((c,h)=>{const u=h+1,d=jt("div",void 0,"line");d.id=`mission-line-${u}`,d.dataset.line=String(u),d.setAttribute("role","option"),d.setAttribute("aria-selected","false"),d.append(jt("span",String(u).padStart(r),"no"),jt("span",c===""?" ":ng(c),"text")),d.addEventListener("click",()=>a(u)),o.push(d)}),t.replaceChildren(...o);const l=c=>{const h=Math.min(Math.max(1,c),s.length),u=this.active.get(i);u!==void 0&&(o[u-1]?.classList.remove("active"),o[u-1]?.setAttribute("aria-selected","false")),this.active.set(i,h);const d=o[h-1];d.classList.add("active"),d.setAttribute("aria-selected","true"),t.setAttribute("aria-activedescendant",d.id),d.scrollIntoView?.({block:"nearest"})};l(this.active.get(i)??1),t.addEventListener("keydown",c=>{const h=c.key,u=this.active.get(i)??1,d=h==="ArrowDown"?u+1:h==="ArrowUp"?u-1:h==="PageDown"?u+eg:h==="PageUp"?u-eg:h==="Home"?1:h==="End"?s.length:null;if(d!==null){c.preventDefault(),l(d);return}(h==="Enter"||h===" ")&&(c.preventDefault(),a(u))})}questionNodes(t,e){const i=[this.dots(t.index,t.max)];if(i.push(jt("p",`question ${t.index} · ${D3[t.difficulty]} · ${t.kind==="choice"?"pick one":"find the line"}`,"note dim")),t.index===1&&!e&&i.push(jt("p",P3,"note dim")),i.push(jt("p",t.prompt,"prompt")),e){const r=e.r,o=jt("p",r.correct?"Right.":"Not quite.",`verdict ${r.correct?"right":"wrong"}`);i.push(o),!r.correct&&t.kind==="choice"&&r.answer!==void 0&&t.choices&&i.push(jt("p",`The answer: ${t.choices[r.answer]}`,"note")),i.push(jt("p",r.explanation,"note"),this.citeBlock(r.cite));const a=jt("div",void 0,"actions");return a.append(this.button("continue",r.next?"next question":"see how it went",()=>this.continue(e))),r.next&&a.append(this.button("flag","this question is wrong",()=>{this.flag(t,!0)},"This question is wrong: discard it; its answer won't count")),i.push(a),i}if(t.kind==="choice"&&t.choices){const r=jt("div",void 0,"choices");r.setAttribute("role","group"),r.setAttribute("aria-label","the four answers"),t.choices.forEach((o,a)=>r.append(this.button(`choice:${a}`,o,()=>{this.answer(t,{choice:a})}))),i.push(r)}else t.fileId&&i.push(this.fileView(t,t.fileId));const s=jt("div",void 0,"actions");return s.append(this.button("flag","this question is wrong",()=>{this.flag(t)},"This question is wrong: discard it and ask another; it won't count")),i.push(s),i}doneNodes(t){const e=[this.dots(Math.min(this.run?.marks.length??0,5),5)],i=jt("div",void 0,"actions");return t.passed?e.push(jt("p",jm(this.paths(t.cleared)),"win"),jt("p","Clear on the map: you understood this version. A later change mists it again, and a short quiz on just the change clears it.","note dim")):(e.push(jt("p",Qm,"note")),i.append(this.button("retry","retry with fresh questions",()=>{this.start(this.target)}))),i.append(this.button("done","close",()=>this.close())),e.push(i),e}render(){if(!this.target)return;const t=this.screen,e=[this.header()];let i;if(t.kind==="loading")e.push(jt("p",Jm(this.target),"note"),jt("p","Nothing is cleared until you answer.","note dim")),i="close";else if(t.kind==="problem"){e.push(jt("p",t.text,"note")),t.next&&e.push(jt("p",t.next,"note dim"));const s=jt("div",void 0,"actions");t.retry&&s.append(this.button("retry","try again",()=>{this.start(this.target)})),s.append(this.button("done","close",()=>this.close())),e.push(s),i=t.retry?"retry":"done"}else t.kind==="question"?(e.push(...this.questionNodes(t.q,t.feedback)),i=t.feedback?"continue":t.q.kind==="choice"?"choice:0":"file"):(e.push(...this.doneNodes(t.done)),i=t.done.passed?"done":"retry");this.root.replaceChildren(...e),this.root.querySelector(`[data-key="${i}"]`)?.focus({preventScroll:!0})}}const se=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i},ig=n=>n instanceof ge?n.title:"something went wrong",sg={planet:"the planet",file:"the file",line:"the line"},U3={secret:"it looks like it holds a secret",excluded:"the scan leaves it out","too-large":"it is too large",empty:"it is empty"},rg=20,og=n=>n.length>Ol?`${n.slice(0,Ol)}…`:n;class tf{constructor(t,e){this.host=t,this.root=e??tf.element(),this.root.addEventListener("keydown",i=>{i.key==="Escape"&&(i.preventDefault(),this.close())})}host;root;view=null;screen={kind:"loading"};files=[];lines=null;active=1;gen=0;busyGen=-1;get busy(){return this.busyGen===this.gen}hold(t){this.busyGen=t,this.root.setAttribute("aria-busy",String(this.busy))}opener=null;static element(){const t=document.getElementById("drill");if(t)return t;const e=document.createElement("aside");return e.id="drill",e.hidden=!0,e.setAttribute("aria-label","Incident drill: find the planted bug"),document.body.append(e),e}get element(){return this.root}get open(){return!this.root.hidden}async start(){const t=++this.gen;if(!this.open){const r=document.activeElement;this.opener=r instanceof HTMLElement&&!this.root.contains(r)?{el:r,panel:r.closest?.("[id]")?.id??null,key:r.dataset.key??null}:null}this.view=null,this.lines=null,this.files=[],this.root.hidden=!1;const e=this.host.drill;if(!e)return this.show({kind:"problem",text:"Drills need `commet open`: this view has no repository.",next:"",retry:!1});this.show({kind:"loading"}),this.host.announce("Incident drill: your agent is planting a bug in a copy of one file. This takes about 30 seconds.");const i=await this.host.ensureConsent().catch(()=>!1);if(t!==this.gen)return;if(!i){const r=ls("unasked");return this.show({kind:"problem",text:r.text,next:r.next,retry:!0})}const s=this.host.head();if(s===null)return this.show({kind:"problem",text:"The map hasn't loaded yet.",next:"Try again in a moment.",retry:!0});try{const r=await e.start({at:s});if(t!==this.gen)return;if(!r.ok){if(r.error==="unknown-head")return await this.host.refreshFog(),t!==this.gen?void 0:this.show({kind:"problem",text:"The repository changed before the drill started.",next:"Start it again.",retry:!0});if(r.error==="unavailable"){const o=ls(r.reason);return this.show({kind:"problem",text:o.text,next:o.next,retry:!0})}return r.error==="not-sendable"?this.show({kind:"problem",text:`A file the drill picked may not be sent to an agent: ${U3[r.why]}.`,next:"",retry:!1}):this.show({kind:"problem",text:"There is nothing left to drill on: every file is understood or trivial.",next:"",retry:!1})}this.view={drillId:r.drillId,symptom:r.symptom,error:r.error,step:r.step,hintsUsed:r.hintsUsed,...r.recorded?{recorded:!0}:{}},this.host.announce(`Incident: ${r.symptom} Error: ${r.error}. Fly to the planet you think it's on.`),this.show({kind:"step",note:null,hint:null})}catch(r){t===this.gen&&this.show({kind:"problem",text:`The drill couldn't start: ${ig(r)}`,next:"Try again.",retry:!0})}}focusChanged(){this.open&&this.view?.step==="planet"&&this.screen.kind==="step"&&this.render(!1)}close(){if(!this.open)return;this.gen++,this.root.hidden=!0,this.root.replaceChildren(),this.view=null;const t=this.opener;this.opener=null;const e=t?.el.isConnected?t.el:t?.panel&&t.key?document.getElementById(t.panel)?.querySelector(`[data-key="${CSS.escape(t.key)}"]`)??null:null;e?e.focus({preventScroll:!0}):this.host.release()}async send(t){const e=this.host.drill,i=this.view;if(!e||!i||this.busy)return;const s=this.gen;this.hold(s);try{const r=await e.answer(t);if(s!==this.gen)return;if(!r.ok)return r.error==="unknown-head"?(await this.host.refreshFog(),s!==this.gen?void 0:this.show({kind:"problem",text:"The repo changed during the drill, so nothing was cleared.",next:"Start a new drill.",retry:!0})):this.show({kind:"problem",text:"This drill has ended on the server (it may have restarted).",next:"Start a new drill.",retry:!0});if(r.done)return r.done.found&&await this.host.refreshFog(),s!==this.gen?void 0:(this.host.announce(r.done.found?`Bug found in ${r.done.path}. Fog cleared over it.`:`The bug was in ${r.done.path}, lines ${r.done.bug.startLine}–${r.done.bug.endLine}.`),this.show({kind:"done",done:r.done}));if(!r.correct)return this.host.announce("Not there. Try again, or ask for a hint."),this.show({kind:"step",note:t.step==="planet"?"Not on that planet.":t.step==="file"?"Not in that file.":"Not that line.",hint:this.screen.kind==="step"?this.screen.hint:null});if(i.step=r.step,r.step==="file")this.files=r.files??[],this.host.announce(`Right planet. Now the file: ${this.files.length} files here.`);else if(r.step==="line"){const o=await e.file(i.drillId).catch(()=>null);if(s!==this.gen)return;if(!o?.ok)return this.show({kind:"problem",text:"The read-only copy couldn't be loaded: this drill may have ended on the server (it may have restarted).",next:"Start a new drill.",retry:!0});this.lines=o.lines,this.active=1,this.host.announce("Right file. Now the line, in the read-only copy with the planted bug.")}this.show({kind:"step",note:null,hint:null})}catch(r){s===this.gen&&this.show({kind:"problem",text:`The answer wasn't sent: ${ig(r)}`,next:"Start a new drill.",retry:!0})}finally{this.busyGen===s&&this.hold(-1)}}async hint(){const t=this.host.drill,e=this.view;if(!t||!e||this.busy)return;const i=this.gen,s=e.step;this.hold(i);try{const r=await t.hint({drillId:e.drillId}).catch(()=>null);if(i!==this.gen||this.view!==e||e.step!==s||this.screen.kind!=="step")return;if(!r?.ok||r.step!==s){this.host.announce("The hint couldn't be loaded.");return}e.hintsUsed=r.hintsUsed,this.host.announce(`Hint: ${r.hint}`),this.show({kind:"step",note:this.screen.note,hint:{step:s,text:r.hint}})}finally{this.busyGen===i&&this.hold(-1)}}show(t){this.screen=t,this.render()}button(t,e,i,s){const r=se("button",e);return r.type="button",r.dataset.key=t,s&&r.setAttribute("aria-label",s),r.addEventListener("click",i),r}stepNodes(t,e){const i=[se("p",`Incident: ${t.symptom}`,"prompt"),se("pre",t.error,"error")],s=gf.indexOf(t.step),r=se("p",gf.map((a,l)=>`${l<s?"✓":l===s?"▸":"·"} ${a}`).join("   "),"note dim");if(r.setAttribute("aria-label",`step: find ${sg[t.step]}`),i.push(r,se("p",`hints used: ${t.hintsUsed}`,"note dim")),e.note&&i.push(se("p",e.note,"verdict wrong")),e.hint?.step===t.step&&i.push(se("p",`Hint: ${e.hint.text}`,"note")),t.step==="planet"){const a=this.host.focused();i.push(se("p","Fly to the planet you think it's on: click it in the map, or use the bracket keys. Free flight means the root files (the star).","note dim")),i.push(this.button("here",a.home===null?"it's in the root files (the star)":`it's on ${a.name}`,()=>{this.send({drillId:t.drillId,step:"planet",home:this.host.focused().home??"star"})}))}else if(t.step==="file"){const a=se("div",void 0,"choices");a.setAttribute("role","group"),a.setAttribute("aria-label","the files on this planet");for(const l of this.files)a.append(this.button(`file:${l.fileId}`,l.path,()=>{this.send({drillId:t.drillId,step:"file",fileId:l.fileId})}));this.files.length===0&&a.append(se("p","No files are drawn on this planet.","note")),i.push(a)}else i.push(this.fileView(t));const o=se("div",void 0,"actions");return o.append(this.button("hint",`hint for ${sg[t.step]}`,()=>{this.hint()}),this.button("reveal","show me the bug",()=>{this.send({drillId:t.drillId,step:"reveal"})},"Give up and show the bug: nothing is cleared")),i.push(o),i}fileView(t){const e=se("div",void 0,"point");e.append(se("p","A read-only copy with the planted bug: nothing here is in your repository. Pick the broken line: click it, or use the arrow keys and Enter.","note dim"));const i=se("div",void 0,"file");i.tabIndex=0,i.dataset.key="file",i.setAttribute("role","listbox"),i.setAttribute("aria-label","the read-only copy with the planted bug, one line per option");const s=this.lines??[],r=String(s.length).length,o=s.map((a,l)=>{const c=se("div",void 0,"line");return c.id=`drill-line-${l+1}`,c.dataset.line=String(l+1),c.setAttribute("role","option"),c.setAttribute("aria-selected",String(l+1===this.active)),l+1===this.active&&c.classList.add("active"),c.append(se("span",String(l+1).padStart(r),"no"),se("span",a===""?" ":og(a),"text")),c.addEventListener("click",()=>{this.send({drillId:t.drillId,step:"line",line:l+1})}),c});return o.length===0?i.append(se("p","The copy couldn't be loaded.","note")):i.append(...o),o.length>0&&i.setAttribute("aria-activedescendant",`drill-line-${this.active}`),i.addEventListener("keydown",a=>{const l=a.key,c=l==="ArrowDown"?this.active+1:l==="ArrowUp"?this.active-1:l==="PageDown"?this.active+rg:l==="PageUp"?this.active-rg:l==="Home"?1:l==="End"?s.length:null;if(c!==null&&s.length>0){a.preventDefault(),o[this.active-1]?.classList.remove("active"),o[this.active-1]?.setAttribute("aria-selected","false"),this.active=Math.min(Math.max(1,c),s.length),o[this.active-1].classList.add("active"),o[this.active-1].setAttribute("aria-selected","true"),i.setAttribute("aria-activedescendant",`drill-line-${this.active}`),o[this.active-1].scrollIntoView?.({block:"nearest"});return}(l==="Enter"||l===" ")&&(a.preventDefault(),this.send({drillId:t.drillId,step:"line",line:this.active}))}),e.append(i),e}doneNodes(t){const e=[t.found?se("p",`Bug found in ${t.path}. Fog cleared over it.`,"win"):se("p",`The bug was in ${t.path}, lines ${t.bug.startLine}–${t.bug.endLine}.`,"note")];e.push(se("p",t.explanation,"note"),se("p","Your real file, read-only, with the planted change as a diff (nothing was ever written to it):","note dim"));const i=se("pre",void 0,"lines diff");i.tabIndex=0,i.setAttribute("aria-label",`${t.path}, read-only, with the planted change`);const{startLine:s,before:r,after:o}=t.change,a=String(Math.max(t.lines.length,s-1+o.length)).length,l=(h,u,d,f)=>se("span",`${String(h).padStart(a)} ${u} ${og(d)}
`,f);t.lines.slice(0,s-1).forEach((h,u)=>i.append(l(u+1," ",h,"ctx"))),r.forEach((h,u)=>i.append(l(s+u,"-",h,"del"))),o.forEach((h,u)=>{const d=l(s+u,"+",h,"add");s+u===t.bug.startLine&&(d.dataset.key="bug"),i.append(d)}),t.lines.slice(s-1+r.length).forEach((h,u)=>i.append(l(s+r.length+u," ",h,"ctx"))),e.push(i);const c=se("div",void 0,"actions");return c.append(this.button("again","another drill",()=>{this.start()}),this.button("done","close",()=>this.close())),e.push(c),e}render(t=!0){const e=se("div",void 0,"top");e.append(se("h2","Incident drill")),this.view?.recorded&&e.append(se("span","recorded","tag")),e.append(this.button("close","end drill",()=>this.close(),"End the drill and close it"));const i=[e],s=this.screen;let r="close";if(s.kind==="loading")i.push(se("p","Your agent is planting a bug in a copy of one file (never in your repository). This takes about 30 seconds.","note"));else if(s.kind==="problem"){i.push(se("p",s.text,"note")),s.next&&i.push(se("p",s.next,"note dim"));const l=se("div",void 0,"actions");s.retry&&l.append(this.button("retry","try again",()=>{this.start()})),l.append(this.button("done","close",()=>this.close())),i.push(l),r=s.retry?"retry":"done"}else s.kind==="step"&&this.view?(i.push(...this.stepNodes(this.view,s)),r=this.view.step==="planet"?"here":this.view.step==="file"?this.files[0]?`file:${this.files[0].fileId}`:"hint":"file"):s.kind==="done"&&(i.push(...this.doneNodes(s.done)),r="done");const o=this.root.contains(document.activeElement)?document.activeElement.dataset.key:void 0;this.root.setAttribute("aria-busy",String(this.busy)),this.root.replaceChildren(...i);const a=t?r:o;a&&this.root.querySelector(`[data-key="${a}"]`)?.focus({preventScroll:!0}),s.kind==="done"&&this.root.querySelector('[data-key="bug"]')?.scrollIntoView?.({block:"center"})}}function B3(n){const t=n.mission;if(!t)return null;if(n.done)return{label:`Today's mission done: ${t.path}`,name:`Today's mission is done: fog cleared over ${t.path}`};const e=t.why==="changed"?"changed most recently by someone else":"one of your foggiest areas";return{label:`Today's mission: chart ${t.path}`,name:`Today's mission: chart ${t.path}, ${e}. Starts a quiz on it.`}}class z3{constructor(t,e=document.getElementById("hud")){this.onStart=t,this.el=document.createElement("div"),this.el.id="daily",this.el.hidden=!0,(e??document.body).append(this.el)}onStart;el;shown=null;get element(){return this.el}mark(t){if(t===null){delete this.el.dataset.tour,delete this.el.dataset.tourText;return}this.el.dataset.tour="mission",this.el.dataset.tourText=`chart ${t}, a short quiz on one file`}set(t){const e=t&&B3(t);if(!t||!e){this.shown=null,this.el.hidden=!0,this.el.replaceChildren(),this.mark(null);return}if(this.shown&&JSON.stringify(this.shown)===JSON.stringify(t))return;this.shown=t;const i=this.el.contains(document.activeElement);let s;if(t.done)s=document.createElement("p"),s.className="done";else{const r=document.createElement("button");r.type="button";const o=t.mission;r.addEventListener("click",()=>this.onStart(o)),s=r}s.textContent=e.label,s.setAttribute("aria-label",e.name),this.el.replaceChildren(s),this.el.hidden=!1,this.mark(t.done?null:t.mission.path),i&&s.focus({preventScroll:!0})}}const W3=600*1e3;function $3(n,t){const e=()=>{t.doc.hidden||n()};t.doc.addEventListener("visibilitychange",e),t.win.addEventListener("focus",n);const i=t.every(n,W3);return()=>{t.doc.removeEventListener("visibilitychange",e),t.win.removeEventListener("focus",n),t.stop(i)}}const Te=(n,t,e)=>{const i=document.createElement(n);return t!==void 0&&(i.textContent=t),e!==void 0&&(i.className=e),i},Rh=n=>n instanceof ge?n.title:"something went wrong",G3=n=>n.slice(n.lastIndexOf("/")+1),ag="Your agent is tracing a flow through this file and the files it imports. This takes about 30 seconds.",H3="Click the planet it's on, open the file in the directory view, or, for a root file, the star button.";class ef{constructor(t,e){this.host=t,this.root=e??ef.element(),this.root.addEventListener("keydown",i=>{i.key==="Escape"&&(i.preventDefault(),this.close())})}host;root;file=null;run=null;screen={kind:"loading"};gen=0;busy=!1;opener=null;claim=!1;static element(){const t=document.getElementById("chain");if(t)return t;const e=document.createElement("aside");return e.id="chain",e.hidden=!0,e.setAttribute("aria-label","Mission: trace a call chain"),document.body.append(e),e}get element(){return this.root}get open(){return!this.root.hidden}get awaiting(){return this.open&&this.screen.kind==="hop"&&!this.busy}async start(t){const e=++this.gen;if(!this.open){const o=document.activeElement;this.opener=o instanceof HTMLElement&&!this.root.contains(o)?o:null}this.file=t,this.run=null,this.busy=!1,this.claim=!0,this.root.hidden=!1,this.host.draw(null);const i=this.host.chain;if(!i)return this.show({kind:"problem",text:"Call chains need `commet open`: this view has no repository to trace.",retry:!1});this.show({kind:"loading"}),this.host.announce(`Trace a chain from ${t.path}. ${ag}`);let s=!1;try{s=await this.host.ensureConsent()}catch(o){e===this.gen&&this.show({kind:"problem",text:`The agent's status couldn't be read: ${Rh(o)}`,retry:!0});return}if(e!==this.gen)return;if(!s){const o=ls("unasked");return this.show({kind:"problem",text:`${o.text} ${o.next}`,retry:!0})}const r=this.host.head();if(r===null)return this.show({kind:"problem",text:"The map hasn't loaded yet. Try again in a moment.",retry:!0});try{const o=await i.start({at:r,fileId:t.fileId});if(e!==this.gen)return;if(!o.ok)return o.error==="unknown-head"&&await this.host.refreshFog(),e!==this.gen?void 0:this.show({kind:"problem",text:V3(o),retry:o.error!=="not-found"});this.run={chainId:o.chainId,recorded:o.recorded===!0,steps:[{step:o.start,found:null}]},this.drawRun(),this.host.announce(`Hop 1 of ${o.hop.hops}. ${o.hop.prompt}`),this.show({kind:"hop",hop:o.hop,hint:null,last:null})}catch(o){e===this.gen&&this.show({kind:"problem",text:`The chain couldn't start: ${Rh(o)}`,retry:!0})}}async answer(t){const e=this.run,i=this.host.chain,s=this.screen;if(!e||!i||s.kind!=="hop"||this.busy)return;const r=this.gen;this.busy=!0,this.root.setAttribute("aria-busy","true");try{const o=await i.answer({chainId:e.chainId,hop:s.hop.hop,target:t});if(r!==this.gen)return;if(!o.ok)return o.error==="unknown-head"?(await this.host.refreshFog(),r!==this.gen?void 0:this.show({kind:"problem",text:"The repo changed during the chain, so nothing was cleared. Start it again on the new version.",retry:!0})):this.show({kind:"problem",text:"This chain has ended on the server (it may have restarted). Start it again.",retry:!0});if(o.step&&(e.steps.push({step:o.step,found:o.correct}),this.drawRun()),o.done)return o.done.passed&&await this.host.refreshFog(),r!==this.gen?void 0:(this.host.announce(lg(o.done,e.steps.map(c=>c.step.path))),this.show({kind:"done",done:o.done}));const a=o.next,l=o.correct?`Right: ${o.step.path}.`:o.revealed?`It was ${o.step.path}.`:`Not there. ${o.hint??""}`;this.host.announce(`${l} Hop ${a.hop} of ${a.hops}. ${a.prompt}`),this.show({kind:"hop",hop:a,hint:o.correct||o.revealed?null:o.hint??null,last:o.correct?"right":o.revealed?"revealed":null})}catch(o){r===this.gen&&this.show({kind:"problem",text:`The answer wasn't sent: ${Rh(o)}`,retry:!0})}finally{r===this.gen&&(this.busy=!1,this.root.setAttribute("aria-busy","false"))}}close(){if(!this.open)return;this.gen++,this.root.hidden=!0,this.root.replaceChildren(),this.run=null,this.busy=!1,this.host.draw(null);const t=this.opener?.isConnected?this.opener:null;this.opener=null,t?t.focus({preventScroll:!0}):this.host.release()}drawRun(){this.host.draw(this.run?this.run.steps.map(t=>t.step.home):null)}show(t){this.screen=t,this.render()}button(t,e,i,s){const r=Te("button",e);return r.type="button",r.dataset.key=t,s&&r.setAttribute("aria-label",s),r.addEventListener("click",i),r}stepsEl(){const t=Te("ol",void 0,"steps");t.setAttribute("aria-label","the chain so far");for(const[e,{step:i,found:s}]of(this.run?.steps??[]).entries()){const r=Te("li",void 0,s===!1?"step revealed":"step"),o=Te("p",void 0,"head");o.append(Te("span",i.symbol,"symbol"),Te("span",` in ${i.path}`,"path"));const a=e===0?"start":i.imported?"import":"agent says";o.append(Te("span",s===!1?`${a} · revealed`:a,"tag")),r.append(o,Te("p",i.why,"why"));const l=Te("pre",i.cite.lines.map((c,h)=>`${String(i.cite.startLine+h).padStart(4)}| ${c}`).join(`
`),"lines");l.setAttribute("aria-label",`${i.path}, lines ${i.cite.startLine} to ${i.cite.endLine}`),r.append(l),t.append(r)}return t}render(){const t=this.screen,e=Te("div",void 0,"top");e.append(Te("h2",`Trace a chain from ${this.file?G3(this.file.path):"a file"}`)),this.run?.recorded&&e.append(Te("span","recorded","tag")),e.append(this.button("end","end",()=>this.close(),"End the chain mission"));const i=[e];if(t.kind==="loading")i.push(Te("p",ag,"note"));else if(t.kind==="problem"){if(i.push(Te("p",t.text,"note")),t.retry&&this.file){const l=this.file;i.push(this.button("retry","try again",()=>{this.start(l)}))}}else if(i.push(this.stepsEl()),t.kind==="hop"){t.last==="right"&&i.push(Te("p","Right.","verdict right")),t.last==="revealed"&&i.push(Te("p","Revealed: that hop won't count.","verdict wrong")),i.push(Te("p",`Hop ${t.hop.hop} of ${t.hop.hops}`,"dim"),Te("p",t.hop.prompt,"prompt")),t.hint&&i.push(Te("p",`Not there. ${t.hint}`,"verdict wrong")),i.push(Te("p",H3,"dim"));const l=Te("div",void 0,"actions");l.append(this.button("star","the star (root files)",()=>{this.answer({star:!0})},"It goes to a root file, by the star")),i.push(l)}else if(i.push(Te("p",lg(t.done,(this.run?.steps??[]).map(l=>l.step.path)),t.done.passed?"win":"note")),!t.done.passed&&this.file){const l=this.file;i.push(this.button("retry","try again",()=>{this.start(l)}))}const s=document.activeElement,r=s!==null&&this.root.contains(s),o=r?s.dataset?.key:void 0;if(this.root.replaceChildren(...i),!r&&!this.claim)return;this.claim=!1,(o&&this.root.querySelector(`[data-key="${o}"]`)||this.root.querySelector('[data-key="star"], [data-key="retry"], [data-key="end"]'))?.focus({preventScroll:!0})}}function V3(n){switch(n.error){case"no-chain":return"No chain to trace from here: this file imports nothing Commet can show your agent, or its chain named a file it wasn't shown. Try a file that imports others.";case"unknown-head":return"The repository changed before the chain started. The map has been updated; start it again.";case"not-found":return"That file isn't in this scan any more.";case"not-sendable":return"This file can't be sent to your agent (a secret, an excluded or a too-large file).";case"unavailable":{const t=ls(n.reason);return`${t.text} ${t.next}`}}}function lg(n,t){return n.passed?`You traced it: ${t.join(" → ")}. Those ${t.length} files are clear.`:`Not traced yet: ${n.found} of ${n.hops} hops found on your own, so nothing was cleared. Try again and trace it without the hints.`}function X3(n,t){const e=iu(n,t)[0];return e?{fileId:e.fileId,path:e.path}:null}const q3="(prefers-reduced-motion: reduce)",Y3=Math.round(A0*Be/1e3),Av=n=>n instanceof ge?n:new ge("The view hit an internal error.",[n instanceof Error?n.message:String(n)]),Ih=n=>n.slice(0,7),cg=n=>`${n} ${n===1?"file":"files"}`;function hg(n,t,e,i){if("fog"in t&&t.fog.head===n)return{fog:t.fog,notice:i?`fog view updated (${Ih(n)})`:null,held:!1};const s="fog"in t?`fog not applied: the fog is of ${Ih(t.fog.head)} but the layout of ${Ih(n)} (different scans); waiting for the next update`:`fog view unavailable: ${Av(t.error).message}`;return{fog:e?.head===n?e:null,notice:s,held:!0}}async function K3(n,t,e,i={}){const s=matchMedia(q3);let r=br.get()??s.matches,o=xo.get();const a=()=>r||o;let l=ei.default,c=null,h=null,u=!0,d=-1,f=0,p=!1,v=!1,m=null,g=!1,_=null;const E=new Vb(J_);lS(E);let w=null;const T=()=>{const b=n.homePose(Mt());b&&(w=b,E.reset(b))},M=new L3({client:e,fogTicket:()=>n.fogTicket(),applyFog:(b,S)=>n.applyFog(b,S),announce:b=>t.announce(b),release:()=>n.pass.canvas.focus({preventScroll:!0}),beaconTicket:()=>V.ticket(),applyBeacons:(b,S)=>V.apply(b,m,S),focusFile:b=>{y=b,C(b??I.current?.fileId??null)},openStart:(b,S)=>{const O=c1(n.model,b.fileId,S);rn(O,h1(b,O,n.model))},connections:b=>L({fileId:b.fileId,path:b.path,home:null},!1),startMission:(b,S)=>{q(b,S)},startChain:b=>X(b),startDrill:()=>{et.close(),z.start()}}),x=new p1({client:e,open:(b,S)=>rn(b,S),announce:b=>t.announce(b),release:()=>n.pass.canvas.focus({preventScroll:!0}),connections:b=>L({fileId:b.id,path:b.path,home:null},!0),pick:b=>et.awaiting?(et.answer({fileId:b.id}),!0):!1});let y=null,R=!1;const C=b=>{n.focusFile=b,n.focusSince=Mt(),K(),Z()},I=new Ub({client:e,cochange:()=>n.coChange,homeName:b=>b==="star"?"the star":n.model?.planets.find(S=>S.dirId===b)?.path??"a planet not drawn now",homeLook:b=>n.model?.planets.find(S=>S.dirId===b)?.look??null,focus:(b,S,O)=>{rn(S,O),C(b.fileId)},announce:b=>t.announce(b),release:()=>n.pass.canvas.focus({preventScroll:!0})});I.onClose=()=>{C(y),R&&(R=!1,x.open())},x.onOpen=()=>{R=!1,I.close(!1)};const L=(b,S)=>{R=S,x.close(!1),I.open(b),C(b.fileId),t.announce(`connections of ${b.path}`)},D=new Qd({quiz:e.quiz,head:()=>m,ensureConsent:()=>ra(),refreshFog:()=>ze("fog"),announce:b=>t.announce(b),release:()=>n.pass.canvas.focus({preventScroll:!0})}),P=new z3(b=>{et.close(),D.start({mode:"file",fileId:b.fileId,path:b.path})});let B=0;const H=async()=>{if(!e.daily)return;const b=++B,S=await e.daily().catch(()=>null);b===B&&P.set(S&&S.head===m?S:null)};e.daily&&$3(()=>{H()},{doc:document,win:window,every:(b,S)=>setInterval(b,S),stop:b=>clearInterval(b)});const z=new tf({drill:e.drill,head:()=>m,ensureConsent:()=>ra(),refreshFog:()=>ze("fog"),announce:b=>t.announce(b),release:()=>n.pass.canvas.focus({preventScroll:!0}),focused:()=>{const b=c===null?void 0:n.model?.planets[c];return b?{home:b.dirId,name:b.path}:{home:null,name:"the star"}}}),et=new ef({chain:e.chain,head:()=>m,ensureConsent:()=>ra(),refreshFog:()=>ze("fog"),announce:b=>t.announce(b),release:()=>n.pass.canvas.focus({preventScroll:!0}),draw:b=>{n.setChain(b),Z()},bodyName:b=>b==="star"?"the star":n.model?.planets.find(S=>S.dirId===b)?.path??"a planet"}),X=b=>{D.close(),z.close(),et.start(b)},q=(b,S)=>{et.close();const O=S??X3(n.fog,b);if(!O){t.announce("no mission here: nothing left to understand on it, or the fog view isn't loaded");return}return D.start({mode:"file",...O})},Z=()=>{u=!0,xe.wake()},dt=()=>{const b=devicePixelRatio||1;n.resize(l,innerWidth,innerHeight,b);const S=Br(n.labels.px);t.scale(S,b),M.scale(S,b),x.scale(S,b),Ae.scale(S,b),Ae.rescale(),Yt.scale(S,b),Z()},Mt=()=>f,K=()=>{const b=n.model;b&&t.summary(PM(b,c,n.fog,n.beacons,n.coChangeLines(c)))};DM(()=>K());const lt=()=>{const b=n.model,S=c===null?null:b?.planets[c];t.announce(S?`focused ${mx(S,n.fog).join(", ")}`:"free flight"),K()},k=(b,S=null)=>{c=b,n.focusSince=Mt(),h=b===null?null:n.model?.planets[b]?.dirId??null;const O=b===null?void 0:n.model?.planets[b],st=O&&S!==null?a_(O,S,Mt()+(a()?0:Y3)):void 0;E.focus(b===null?null:n.focusTarget(b,Mt()),r,st),M.select(h,b===null?null:n.model?.planets[b]?.path??null),lt(),z.focusChanged(),u=!0};let nt="";n.onFog=b=>{M.setFog(b),x.setFog(b);const{cleared:S,refogged:O}=n.fogChange,st=n.fogNotice;S||O?t.announce(nt=[S?`charted ${cg(S)}`:"",O?`${cg(O)} refogged`:""].filter(Boolean).join(", ")):st&&st!=="no fog view"&&t.announce(`${st}: every file is drawn uncharted until the next update`),K(),Z()};const V=new Eb({view:n,client:e,announce:b=>t.announce(b),changed:()=>{K(),Z()}}),rt=new Tb({view:n,client:e,announce:b=>t.announce(b),changed:()=>{K(),Z(),I.refresh(!1)}}),Ct=new bM({view:n,client:e,announce:b=>t.announce(b),redraw:()=>Z(),release:()=>n.pass.canvas.focus({preventScroll:!0}),others:()=>[It("panel"),It("tree"),It("connections")],hudBottom:()=>t.bottom()}),ot=new Ow({view:n,client:e,announce:b=>t.announce(b),redraw:()=>Z(),release:()=>n.pass.canvas.focus({preventScroll:!0}),others:()=>[It("panel"),It("tree"),It("connections")],hudBottom:()=>t.bottom(),reframe:()=>{w!==null&&E.pose()===w&&!E.focused()&&!E.moving()&&(T(),Z())},ensureConsent:()=>ra()}),Pt=new gM({view:n,client:e,announce:b=>t.announce(b),redraw:()=>Z(),release:()=>n.pass.canvas.focus({preventScroll:!0}),others:()=>[It("panel"),It("tree"),It("connections")],hudBottom:()=>t.bottom()});n.onHomeMoved=()=>{w!==null&&E.pose()===w&&!E.focused()&&!E.moving()&&(T(),Z())};const Wt=()=>{Ct.deselect(),ot.deselect(),Pt.deselect()};let _t=Promise.resolve();const ie=()=>n.pass.canvas.focus({preventScroll:!0}),Yt=new JM(UM({view:n,client:e,announce:b=>t.announce(b),release:ie,redraw:()=>Z(),drones:Ct,crew:ot,debris:Pt,home:()=>{T(),k(null)},focus:b=>k(b),deselect:Wt,ready:()=>_t,still:()=>w!==null&&E.pose()===w&&!E.focused()&&!E.moving(),hudBottom:()=>t.bottom(),frame:()=>Mt(),pose:()=>E.pose(),focused:()=>c})),Ae=i.help??new Ev(Mv());Ae.release=ie,Ae.replay=()=>Yt.start();const ce=()=>e.fog().then(b=>({fog:b}),b=>({error:b})),sn=async()=>{try{const b=n.fogTicket(),S=ce(),O=await e.layout(),st=hg(O.source.head,await S,n.fog,g);nt="",await n.load(O,st.fog,{ticket:b}),m=O.source.head,g=st.held,t.clearError();const j=n.model;(!p||!v&&j.planets.length>0)&&T(),v=j.planets.length>0,p=!0;const ct=h===null?-1:j.planets.findIndex(ut=>ut.dirId===h);if(ct>=0){c=ct,M.select(h,j.planets[ct].path);const ut=n.focusTarget(ct,Mt());ut&&E.track(ut)}else c!==null&&k(null);x.setLayout(O),I.setLayout(O),lt(),nt&&t.announce(nt),st.notice&&t.announce(st.notice),_&&t.announce(_),_t=Promise.allSettled([Ct.refresh(m),ot.refresh(m),Pt.refresh(m)]),Yt.rescan(),V.refresh(m),rt.refresh(m),H(),Z()}catch(b){const S=Av(b);t.error(S.title,S.detail)}},Pe=async()=>{if(m===null)return;const b=n.fogTicket(),S=hg(m,await ce(),n.fog,g);S.fog!==n.fog&&n.applyFog(S.fog,b),g=S.held,S.notice&&t.announce(S.notice)};let Ke=null,Ze=null;const ze=b=>(Ze!=="layout"&&(Ze=b),Ke||(Ke=(async()=>{for(;Ze!==null;){const S=Ze;Ze=null,await(S==="layout"?sn():Pe())}Ke=null})(),Ke)),U=new v1(n.pass.canvas,{wake:()=>xe.wake(),click:(b,S)=>{if(!p)return;const O=n.arrowAt(b,S);if(O!==null){Wt(),k(O<0?null:O);return}if(Ct.pick(b,S,E.pose(),Mt())){ot.deselect(),Pt.deselect();return}if(ot.pick(b,S,E.pose(),Mt())){Ct.deselect(),Pt.deselect();return}if(Pt.pick(b,S,E.pose(),Mt())){Ct.deselect(),ot.deselect();return}const st=n.pickAt(b,S,E.pose(),Mt());st!==null&&et.awaiting&&et.answer({dirId:n.model.planets[st].dirId}),st!==null&&(Wt(),k(st))},cycle:b=>{Wt();const S=n.model?.planets.length??0;S!==0&&k(c===null?b>0?0:S-1:(c+b+S)%S)},release:()=>{Wt(),k(null)},home:()=>{Wt(),n.model&&(T(),k(null))}}),rn=(b,S)=>{const O=n.model;if(!(!p||!O)){if(Wt(),b.kind==="star"||b.kind==="moonlet")T(),k(null);else{const st=O.planets.findIndex(j=>j.dirId===b.planet);if(st<0){t.announce("not focused: its planet isn't on the map drawn now; waiting for the next update");return}k(st,b.kind==="settlement"||b.kind==="continent"?b.cell:null)}t.announce(S),Z()}},xe=FM(({frame:b,dtMs:S})=>{if(f=b,!p)return;const O=Mt();let st=E.step(U.take(),S);if(c!==null&&!E.focused()&&(c=h=null,M.select(null,null),lt(),z.focusChanged()),c!==null){const j=n.focusTarget(c,O);j&&(st=E.track(j)||st)}!st&&!u&&O===d||(Ct.dock(O,E.pose(),c),ot.dock(O,E.pose(),c),Pt.dock(O,E.pose(),c),Yt.relayout(),n.draw(O,E.pose(),c),d=O,u=!1)},()=>!a()||U.busy()||E.moving()||u,()=>!a()),pe=b=>{r=b,n.reducedMotion=a(),b&&E.settle(),Z()};t.onPixelHeight=b=>{l=b,dt()};const vt=n.showHelp;n.showHelp=vt&&!xr.get(),xr.subscribe(b=>{n.showHelp=vt&&!b,Z()}),n.reducedMotion=a(),n.noFlashes=vo.get(),br.subscribe(b=>pe(b??s.matches)),xo.subscribe(b=>{o=b,pe(r)}),vo.subscribe(b=>{n.noFlashes=b,Z()}),s.addEventListener("change",()=>{br.get()===null&&pe(s.matches)}),_r.subscribe(dt),addEventListener("resize",dt);const we=[It("panel"),It("drone-panel"),It("crew-panel"),It("debris-panel"),It("tree"),It("connections"),It("tour"),It("help-panel")];we.push(D.element,z.element,et.element),n.covered=()=>SM(n.labels.canvas,we);const Nt=new ResizeObserver(Z);for(const b of we)Nt.observe(b);dt(),await ze("layout");let kt=!1;e.follow(b=>{b.type==="rescan"?(_=b.ok?null:`automatic rescan failed (exit ${b.exitCode}): showing the last scan; the terminal running \`commet open\` says why`,t.announce(_??"automatic rescan works again")):b.type==="layout"||b.type==="fog"?(ze(b.type),b.type==="fog"&&(rt.refresh(m),H())):b.type==="snapshot"&&b.head===m?(Ct.refresh(m),ot.refresh(m),Pt.refresh(m),V.refresh(m),rt.refresh(m),I.refresh(!0)):b.type==="beacons"&&V.refresh(m)},b=>{if(b==="live"){_=null,ze("layout"),kt&&t.announce("live updates resumed"),kt=!1;return}kt=!0,t.announce(b)}),n.pass.canvas.focus({preventScroll:!0}),Yt.autoStart()}const Tv={value:"o",keys:["O"],does:"open these accessibility settings"},Z3=[...g1,Tv],J3="(prefers-reduced-motion: reduce)",j3={100:"100%",150:"150%",200:"200%"},Q3=2,tI={normal:"normal",wide:"wide"},ug="for this page only: this browser didn't let it be remembered";function eI(n){const t=Ut("table","keys"),e=Ut("tr");for(const s of["Key","What it does"]){const r=Ut("th",void 0,s);r.scope="col",e.append(r)}t.append(Ut("thead")),t.tHead.append(e);const i=Ut("tbody");for(const s of n){const r=Ut("tr"),o=Ut("td");s.keys.forEach((a,l)=>{l>0&&o.append(" or "),o.append(Ut("kbd",void 0,a))}),r.append(o,Ut("td",void 0,s.does)),i.append(r)}return t.append(i),t}function Lh(n){return[...n.querySelectorAll("button, input")].filter(t=>t instanceof HTMLInputElement&&t.type==="radio"&&!t.checked?!1:!t.disabled&&t.getClientRects().length>0)}class nI{root=It("settings");status=Ut("p","sr");fonts;sizes;spacings;highContrast;reduce;pause;calm;media=matchMedia(J3);opener=null;constructor(){const t=this.root;t.setAttribute("aria-modal","true"),t.setAttribute("aria-labelledby","settings-title");const e=Ut("div","top"),i=Ut("h2",void 0,"Accessibility settings");i.id="settings-title";const s=Ut("button",void 0,"Close");s.type="button",s.addEventListener("click",()=>this.close()),e.append(i,s);const r=Ut("p","note","Each change shows at once, on the map beside this, and is remembered in this browser."),o=Ut("div","body");this.fonts=Qa(o,"Font","settings-font",R0,p=>Kc[p],"OpenDyslexic or plain is easier for some readers to read. Each is shown in its own face. Diffs and commands stay monospace, and planet names on the map stay in the pixel font.");for(const p of this.fonts)p.nextElementSibling?.classList.add("face",p.value);this.sizes=Qa(o,"Text size","settings-size",I0,p=>j3[p],"All text in the panels and controls. The pixel font grows in whole pixels, so it stays sharp. Planet names on the map keep their size."),this.spacings=Qa(o,"Spacing","settings-spacing",L0,p=>tI[p],"Wide adds space between letters, words and lines of text, which some readers find easier. The pixel font keeps its own spacing; diffs and commands keep theirs, so their columns line up.");const a=Ut("fieldset");a.append(Ut("legend",void 0,"Contrast")),this.highContrast=mr(a,"High-contrast panels and controls","Brighter secondary text, solid 2 px borders and bold focus outlines. The map keeps its own colours.");const l=Ut("fieldset");l.append(Ut("legend",void 0,"Motion")),this.reduce=mr(l,"Reduce motion","Holds every layer still and cuts the camera to where it's going instead of gliding. It follows this system's setting until you change it here."),this.pause=mr(l,"Pause all animation","Holds the orbits, spin, drones and debris still. The camera still glides."),this.calm=mr(l,"No flashes","Fog and debris changes appear at once, with no fog front, flash or sweep. Everything else keeps moving."),o.append(a,l);for(const p of yo)o.append(p.build((v,m)=>this.saved(v,m)));const c=Ut("section","keys"),h=Ut("h3",void 0,"Keys on the map");h.id="settings-keys-title",c.setAttribute("aria-labelledby",h.id),c.append(h,Ut("p","hint","While the map has keyboard focus. Click it, or Tab to it, first."),eI(Z3)),o.append(c);const u=Ut("button","reset","Reset to defaults");u.type="button",u.addEventListener("click",()=>this.reset());const d=Ut("div","actions");d.append(u),this.status.setAttribute("role","status"),t.replaceChildren(e,r,o,d,this.status),this.wire(),this.paintFace(),Yo(()=>this.paintFace()),addEventListener("resize",()=>this.paintFace()),Vl(()=>this.sync()),t.addEventListener("keydown",p=>this.trap(p)),t.addEventListener("close",()=>this.closed()),this.media.addEventListener("change",()=>this.sync()),this.openFrom(It("settings-open"));const f=document.getElementById("demo-settings");f&&this.openFrom(f),It("view").addEventListener("keydown",p=>{p.altKey||p.ctrlKey||p.metaKey||p.key!==Tv.value||(p.preventDefault(),this.open(p.currentTarget))})}get isOpen(){return this.root.open}open(t){this.root.open||(this.opener=t,this.sync(),this.root.showModal(),(Lh(this.root).find(e=>e.closest("fieldset"))??Lh(this.root)[0])?.focus({preventScroll:!0}))}close(){this.root.open&&this.root.close()}openFrom(t){t.setAttribute("aria-haspopup","dialog"),t.setAttribute("aria-controls","settings"),t.addEventListener("click",e=>{e.preventDefault(),this.open(t)})}saved(t,e){this.status.textContent=t?"":`${e} ${ug}`}wire(){const t=(e,i)=>this.saved(e,i);for(const e of this.fonts)e.addEventListener("change",()=>{e.checked&&t(Zh("font",e.value),`the font ${Kc[e.value]}`)});for(const e of this.sizes)e.addEventListener("change",()=>{e.checked&&t(_r.set(e.value),`text size ${e.value}%`)});for(const e of this.spacings)e.addEventListener("change",()=>{e.checked&&t(Ec.set(e.value),`${e.value} spacing`)});this.highContrast.addEventListener("change",()=>t(ja.set(this.highContrast.checked?"high":"normal"),"high contrast")),this.reduce.addEventListener("change",()=>t(br.set(this.reduce.checked),"reduce motion")),this.pause.addEventListener("change",()=>t(xo.set(this.pause.checked),"pause all animation")),this.calm.addEventListener("change",()=>t(vo.set(this.calm.checked),"no flashes"))}sync(){for(const t of this.fonts)t.checked=t.value===yx();for(const t of this.sizes)t.checked=t.value===_r.get();for(const t of this.spacings)t.checked=t.value===Ec.get();this.highContrast.checked=ja.get()==="high",this.reduce.checked=br.get()??this.media.matches,this.pause.checked=xo.get(),this.calm.checked=vo.get();for(const t of yo)t.sync()}reset(){const t=[Zh("font","pixel"),_r.set("100"),Ec.set("normal"),ja.set("normal"),br.set(null),xo.set(!1),vo.set(!1),...yo.flatMap(e=>e.reset())];this.sync(),this.status.textContent=t.every(Boolean)?"every setting is back to its default":`the defaults are back ${ug}`}paintFace(){const t=this.fonts[0]?.nextElementSibling;if(!(t instanceof HTMLElement))return;const e=devicePixelRatio||1;if(t.querySelector(":scope > canvas")?.remove(),!t.querySelector(":scope > .sr")){const i=Ut("span","sr",t.textContent??"");t.replaceChildren(i)}t.prepend(jl(Kc.pixel,Br(Math.max(1,Math.round(Q3*e))),e,Kt.ink))}trap(t){if(t.key!=="Tab")return;const e=Lh(this.root);if(e.length===0)return;const i=e[0],s=e[e.length-1],r=document.activeElement;t.shiftKey&&(r===i||!this.root.contains(r))?(t.preventDefault(),s.focus()):!t.shiftKey&&(r===s||!this.root.contains(r))&&(t.preventDefault(),i.focus())}closed(){this.status.textContent="";const t=this.opener;this.opener=null,t?.isConnected&&t.getClientRects().length>0&&!t.closest("[inert]")?t.focus({preventScroll:!0}):It("view").focus({preventScroll:!0})}}const dg=["....###....",".#..###..#.","..#######..","..##...##..","###.....###","###.....###","###.....###","..##...##..","..#######..",".#..###..#.","....###...."];function iI(n,t){const e=dg.length,i=document.createElement("canvas");i.width=i.height=e*n,i.style.width=i.style.height=`${e*n/t}px`;const s=i.getContext("2d");return s&&(s.fillStyle=Kt.ink,dg.forEach((r,o)=>{for(let a=0;a<r.length;a++)r[a]==="#"&&s.fillRect(a*n,o*n,n,n)})),i}function sI(n,t,e){n.querySelector(":scope > canvas.icon")?.remove();const i=iI(t,e);i.classList.add("icon"),i.setAttribute("aria-hidden","true"),n.prepend(i)}function rI(n,t,e,i){n.querySelector(":scope > .bitmap")?.remove();const s=n.querySelector(":scope > .sr"),r=zr()&&s?.textContent===t;s&&(s.hidden=r);const o=Ql(t,e,i,Kt.ink,r);o.classList.add("bitmap"),n.prepend(o)}class oI{hud=It("hud");counts=It("counts");pixel=It("pixel");pixelLabel=It("pixel-control");gear=It("settings-open");status=It("status");summaryBox=It("summary");errorBox=It("error");shownError=null;px=2;dpr=1;watch=null;onPixelHeight=()=>{};constructor(){this.pixel.min=String(ei.min),this.pixel.max=String(ei.max),this.pixel.value=String(ei.default),this.pixel.addEventListener("input",()=>{this.onPixelHeight(Number(this.pixel.value)),this.paint()}),NM(this.status),Yo(()=>{this.paint(),this.shownError&&this.error(this.shownError.title,this.shownError.detail)})}show(){if(this.hud.hidden=!1,this.watch)return;const t=()=>document.documentElement.style.setProperty("--hud-bottom",`${Math.ceil(this.bottom())}px`);this.watch=new ResizeObserver(t),this.watch.observe(this.hud),this.watch.observe(this.counts),t()}bottom(){return this.hud.hidden?0:Math.max(0,...[this.hud,this.counts].map(t=>{const e=t.getBoundingClientRect();return e.height>0?e.bottom:0}))}scale(t,e){this.px=t,this.dpr=e,this.paint()}paint(){rI(this.pixelLabel,`pixels ${this.pixel.value}`,this.px,this.dpr),sI(this.gear,this.px,this.dpr)}summary(t){this.summaryBox.textContent=t}announce(t){this.status.textContent=t}error(t,e){this.shownError={title:t,detail:e};const i=this.errorBox;if(i.replaceChildren(),zr()){[t,...e].forEach((r,o)=>{const a=Ql(r,this.px,this.dpr,o===0?Kt.ink:Kt.dim,!0);a.classList.add("line"),i.append(a)}),i.hidden=!1;return}const s=document.createElement("p");s.className="sr",s.textContent=[t,...e].join(" "),i.append(s),[t,...e].forEach((r,o)=>{const a=jl(r,this.px,this.dpr,o===0?Kt.ink:Kt.dim);a.classList.add("line"),i.append(a)}),i.hidden=!1}clearError(){this.shownError=null,this.errorBox.hidden=!0,this.errorBox.replaceChildren()}}const Wa=n=>typeof n=="object"&&n!==null&&!Array.isArray(n);function aI(n){if(!Wa(n)||n.schemaVersion!=="demo-drill.1")return{ok:!1,errors:["a recorded drill must be demo-drill.1"]};const t=n.drill,e=n.lines;return typeof n.fileId=="string"&&/^f_[0-9a-f]{12,64}$/.test(n.fileId)&&typeof n.path=="string"&&n.path.length>0&&typeof n.blobSha=="string"&&/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(n.blobSha)&&typeof n.model=="string"&&Array.isArray(e)&&e.length>0&&e.length<=1500&&e.every(s=>typeof s=="string")&&Wa(t)&&typeof t.symptom=="string"&&typeof t.error=="string"&&typeof t.explanation=="string"&&Array.isArray(t.hints)&&t.hints.length===3&&Wa(t.patch)&&Wa(t.bug)&&Array.isArray(t.patch.lines)&&Number.isInteger(t.patch.startLine)&&Number.isInteger(t.patch.endLine)&&t.patch.endLine<=e.length&&Number.isInteger(t.bug.startLine)&&Number.isInteger(t.bug.endLine)?{ok:!0,value:n}:{ok:!1,errors:["a recorded drill is a file, its lines and a planted bug"]}}function lI(n,t,e,i,s){const r=new Map;let o=0;const a=c=>[...c.lines.slice(0,c.drill.patch.startLine-1),...c.drill.patch.lines,...c.lines.slice(c.drill.patch.endLine)],l=(c,h)=>({found:h,fileId:c.rec.fileId,path:c.rec.path,lines:[...c.rec.lines],bug:{...c.rec.drill.bug},explanation:c.rec.drill.explanation,cleared:h?[c.rec.fileId]:[],change:{startLine:c.rec.drill.patch.startLine,before:c.rec.lines.slice(c.rec.drill.patch.startLine-1,c.rec.drill.patch.endLine),after:[...c.rec.drill.patch.lines]}});return{async start(c){const h=await i();if(c.at!==h)return{ok:!1,error:"unknown-head",head:h};const u=await n();if(!u)return{ok:!1,error:"no-target"};const d=await t(u.fileId),f=`demo${++o}`;return r.set(f,{rec:u,home:d==="star"?null:d,step:"planet",hinted:new Set}),{ok:!0,drillId:f,symptom:u.drill.symptom,error:u.drill.error,step:"planet",hintsUsed:0,recorded:!0}},async answer(c){const h=r.get(c.drillId);if(!h)return{ok:!1,error:"not-found"};if(c.step==="reveal")return r.delete(c.drillId),{ok:!0,correct:!1,step:h.step,done:l(h,!1)};if(c.step!==h.step)return{ok:!1,error:"not-found"};const u=c.step==="planet"?(c.home==="star"?null:c.home)===h.home:c.step==="file"?c.fileId===h.rec.fileId:c.line>=h.rec.drill.bug.startLine&&c.line<=h.rec.drill.bug.endLine;return u?h.step==="planet"?(h.step="file",{ok:!0,correct:u,step:"file",files:await e(h.home)}):h.step==="file"?(h.step="line",{ok:!0,correct:u,step:"line"}):(r.delete(c.drillId),await s(h.rec.fileId),{ok:!0,correct:u,step:"line",done:l(h,!0)}):{ok:!0,correct:u,step:h.step}},async hint(c){const h=r.get(c.drillId);return h?(h.hinted.add(h.step),{ok:!0,step:h.step,hint:h.rec.drill.hints[["planet","file","line"].indexOf(h.step)],hintsUsed:h.hinted.size}):{ok:!1,error:"not-found"}},async file(c){const h=r.get(c);return!h||h.step!=="line"?{ok:!1,error:"not-found"}:{ok:!0,fileId:h.rec.fileId,path:h.rec.path,lines:a(h.rec)}}}}function cI(n,t){return n.kind==="choice"?"choice"in t&&t.choice===n.answer:"line"in t&&Number.isInteger(t.line)&&t.line>=n.cite.startLine&&t.line<=n.cite.endLine}function rc(n){let t=0,e=0,i=!1,s=!1;for(const r of n.asked){if(r.outcome!=="right"&&r.outcome!=="wrong"||(t++,r.outcome!=="right"))continue;e++;const o=n.pool[r.q];o.difficulty===3&&(i=!0),o.kind==="point"&&(s=!0)}return{answered:t,right:e,hard:i,point:s}}const Cv=n=>{const t=new Set(n.asked.map(e=>e.q));return n.pool.map((e,i)=>i).filter(e=>!t.has(e))};function Rv(n,t){const e=rc(n),i=Ul-e.answered;if(e.answered+Math.min(i,t.length)<jg)return!1;const s=t.map(a=>n.pool[a]),r=s.some(a=>a.difficulty===3),o=s.some(a=>a.kind==="point");return!e.hard&&!e.point?i>=2?r&&o:s.some(a=>a.difficulty===3&&a.kind==="point"):e.hard?e.point?!0:i>=1&&o:i>=1&&r}function hI(n,t){const e=rc(n),i=Math.min(3,1+e.right),s=c=>{const h=n.pool[c];return(!e.hard&&h.difficulty===3?1:0)+(!e.point&&h.kind==="point"?1:0)},r=(e.hard?0:1)+(e.point?0:1),o=Ul-e.answered<=r;let a=t[0];const l=c=>[o?-s(c):0,Math.abs(n.pool[c].difficulty-i),-s(c),c];for(const c of t.slice(1)){const h=l(c),u=l(a);for(let d=0;d<h.length;d++)if(h[d]!==u[d]){h[d]<u[d]&&(a=c);break}}return a}function nf(n){const t=rc(n);if(t.hard&&t.point&&t.answered>=jg)return{...n,done:{passed:!0}};const e=Cv(n);return t.answered>=Ul||e.length===0||!Rv(n,e)?{...n,done:{passed:!1}}:{...n,asked:[...n.asked,{q:hI(n,e),outcome:"pending"}]}}const fg=n=>nf({pool:n,asked:[],done:null});function Nr(n){if(n.done)return null;const t=n.asked.at(-1);return t&&t.outcome==="pending"?{questionId:n.asked.length-1,q:t.q}:null}function uI(n,t=()=>{}){const e=Nr(n);if(!e)return null;const i=n.pool[e.q],s={questionId:String(e.questionId),kind:i.kind,difficulty:i.difficulty,prompt:i.prompt,index:rc(n).answered+1,max:Ul};if(i.kind==="choice"&&i.choices&&(s.choices=[...i.choices]),i.kind==="point"){const r=t(i.cite.path);r!==void 0&&(s.fileId=r)}return s}const Iv=(n,t)=>({...n,asked:[...n.asked.slice(0,-1),{q:n.asked.at(-1).q,outcome:t}]});function dI(n,t){const e=Nr(n);if(!e)return null;const i=n.pool[e.q],s=cI(i,t);return{correct:s,question:i,state:nf(Iv(n,s?"right":"wrong"))}}function fI(n){const t=Nr(n);return t?{question:n.pool[t.q],state:nf(Iv(n,"flagged"))}:null}function pI(n,t){const e=Nr(n),i=n.asked[t];if(!e||t!==e.questionId-1||!i||i.outcome!=="right"&&i.outcome!=="wrong"||n.asked.some(o=>o.outcome==="withdrawn"))return null;const s={...n,asked:n.asked.map((o,a)=>a===t?{q:o.q,outcome:"withdrawn"}:o)},r=[e.q,...Cv(s)];return Rv(s,r)?{question:n.pool[i.q],state:s}:{question:n.pool[i.q],state:{...s,asked:s.asked.slice(0,-1),done:{passed:!1}}}}const mI=n=>n.asked.map(t=>n.pool[t.q].prompt);function gI(n,t,e,i){const s=new Map,r=new Map,o=new Map;let a=0;const l=h=>uI(h.state,()=>h.rec.fileId),c=h=>{r.set(h.rec.fileId,new Set([...r.get(h.rec.fileId)??[],...mI(h.state)]))};return{async start(h){const u=await e();if(h.at!==u)return{ok:!1,error:"unknown-head",head:u};const d=h.mode==="debrief"?null:await n(h.fileId);if(!d)return{ok:!1,error:"not-recorded",files:await t()};const f=d.questions.filter(_=>!o.get(d.fileId)?.has(_.prompt)),p=f.filter(_=>!r.get(d.fileId)?.has(_.prompt));let v=fg(p);if(v.done&&(v=fg(f)),v.done)return{ok:!1,error:"no-questions"};const m=`demo${++a}`,g={rec:d,state:v};return s.set(m,g),{ok:!0,quizId:m,mode:"file",at:u,files:[{fileId:d.fileId,path:d.path}],question:l(g),recorded:!0}},async answer(h){const u=s.get(h.quizId),d=u&&Nr(u.state);if(!u||!d||String(d.questionId)!==h.questionId)return{ok:!1,error:"not-found"};const f=u.state.pool[d.q];if(f.kind==="choice"!="choice"in h)return{ok:!1,error:"not-found"};const p=dI(u.state,"choice"in h?{choice:h.choice}:{line:h.line});u.state=p.state;const v={ok:!0,correct:p.correct,explanation:f.explanation,cite:{...f.cite,lines:u.rec.lines.slice(f.cite.startLine-1,f.cite.endLine)},...f.kind==="choice"&&f.answer!==void 0?{answer:f.answer}:{}};return p.state.done?(s.delete(h.quizId),c(u),p.state.done.passed?(await i(u.rec.fileId),{...v,done:{passed:!0,cleared:[u.rec.fileId]}}):{...v,done:{passed:!1,cleared:[]}}):{...v,next:l(u)}},async flag(h){const u=s.get(h.quizId),d=u&&Nr(u.state);if(!u||!d)return{ok:!1,error:"not-found"};if(String(d.questionId-1)===h.questionId){const p=pI(u.state,d.questionId-1);return p?(u.state=p.state,o.set(u.rec.fileId,new Set([...o.get(u.rec.fileId)??[],p.question.prompt])),p.state.done?(s.delete(h.quizId),c(u),{ok:!0,done:{passed:!1,cleared:[]}}):{ok:!0,next:l(u)}):{ok:!1,error:"not-found"}}if(String(d.questionId)!==h.questionId)return{ok:!1,error:"not-found"};const f=fI(u.state);return u.state=f.state,o.set(u.rec.fileId,new Set([...o.get(u.rec.fileId)??[],f.question.prompt])),f.state.done?(s.delete(h.quizId),c(u),{ok:!0,done:{passed:!1,cleared:[]}}):{ok:!0,next:l(u)}},async file(h,u){const d=await e();if(u!==d)return{ok:!1,error:"unknown-head",head:d};const f=await n(h);return f?{ok:!0,fileId:h,path:f.path,lines:f.lines}:{ok:!1,error:"not-found"}}}}const Ph=n=>typeof n=="object"&&n!==null&&!Array.isArray(n);function pg(n){if(!Ph(n)||n.schemaVersion!=="demo-quiz.1")return{ok:!1,errors:["a recorded quiz must be demo-quiz.1"]};const t=[];(typeof n.fileId!="string"||!/^f_[0-9a-f]{12,64}$/.test(n.fileId))&&t.push("fileId must be a file id"),(typeof n.path!="string"||n.path.length===0||n.path.length>4096)&&t.push("path must be a path"),(typeof n.blobSha!="string"||!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(n.blobSha))&&t.push("blobSha must be a blob id"),(typeof n.model!="string"||n.model.length>64)&&t.push("model must be a model name");const e=n.lines;(!Array.isArray(e)||e.length===0||e.length>1500||!e.every(r=>typeof r=="string"&&r.length<=4096))&&t.push("lines must be the file's lines");const i=n.questions,s=r=>Ph(r)&&Ph(r.cite)&&r.cite.path===n.path&&Number.isInteger(r.cite.startLine)&&Number.isInteger(r.cite.endLine)&&r.cite.startLine>=1&&r.cite.endLine>=r.cite.startLine&&r.cite.endLine<=(Array.isArray(e)?e.length:0)&&(r.kind==="point"||r.kind==="choice"&&Array.isArray(r.choices)&&r.choices.length===4&&Number.isInteger(r.answer))&&[1,2,3].includes(r.difficulty)&&typeof r.prompt=="string"&&typeof r.explanation=="string";return(!Array.isArray(i)||i.length===0||i.length>8||!i.every(s))&&t.push("questions must be 1–8 questions citing lines of this file"),t.length===0?{ok:!0,value:n}:{ok:!1,errors:t}}const xI=(n,t)=>({start:n,hops:t,at:0,misses:0,found:[]}),oc=n=>n.at>=n.hops.length;function vI(n,t){return"fileId"in t?t.fileId===n.fileId:"dirId"in t?n.home!=="star"&&t.dirId===n.home:n.home==="star"}const Lv=n=>n.at===0?n.start:n.hops[n.at-1];function Dh(n){if(oc(n))return null;const t=Lv(n);return{hop:n.at+1,hops:n.hops.length,misses:n.misses,prompt:`The flow is at ${t.symbol} in ${t.path}. Where does it go next? Point at the file, or the planet it's on.`,from:{fileId:t.fileId,path:t.path,home:t.home,symbol:t.symbol}}}function yI(n,t){const e=n.hops[n.at],i=Lv(n),s=e.home==="star"?"It's a root file, by the star":`It's on ${t(e.home)}`;return e.imported?`${s}; ${i.path} imports it.`:`${s}.`}function _I(n,t,e){if(oc(n))return null;const i=n.hops[n.at];if(vI(i,t))return{correct:!0,step:i,state:{...n,at:n.at+1,misses:0,found:[...n.found,!0]}};const s=n.misses+1;return s<Og.misses?{correct:!1,revealed:!1,hint:yI(n,e),state:{...n,misses:s}}:{correct:!1,revealed:!0,step:i,state:{...n,at:n.at+1,misses:0,found:[...n.found,!1]}}}function bI(n){const t=n.found.filter(Boolean).length,e=oc(n)&&t===n.hops.length,i=e?[n.start.fileId,...n.hops.map(s=>s.fileId)]:[];return{passed:e,cleared:i,found:t,hops:n.hops.length}}const Nh=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),mg=/^f_[0-9a-f]{12,64}$/,SI=/^d_[0-9a-f]{12,64}$/,wI=/^[0-9a-f]{40}$/;function MI(n){const t=[];if(!Nh(n)||n.schemaVersion!=="demo-chain.1")return{ok:!1,errors:["a recorded chain is demo-chain.1"]};(typeof n.fileId!="string"||!mg.test(n.fileId)||typeof n.path!="string"||typeof n.model!="string")&&t.push("a recorded chain names its file and model");const e=n.files;(!Array.isArray(e)||e.length<2||e.length>Og.maxFiles+1||!e.every(s=>Nh(s)&&typeof s.fileId=="string"&&mg.test(s.fileId)&&typeof s.path=="string"&&typeof s.blobSha=="string"&&wI.test(s.blobSha)&&Array.isArray(s.lines)&&s.lines.every(r=>typeof r=="string")&&(s.home==="star"||typeof s.home=="string"&&SI.test(s.home))))&&t.push("a recorded chain lists the files it was sent");const i=Array.isArray(e)?e.length:0;return(!Array.isArray(n.edges)||!n.edges.every(s=>Array.isArray(s)&&s.length===2&&s.every(r=>Number.isInteger(r)&&r>=0&&r<i)))&&t.push("edges are index pairs"),Nh(n.chain)||t.push("a recorded chain has its chain"),t.length===0?{ok:!0,value:n}:{ok:!1,errors:t}}function EI(n,t,e,i){const s=new Map;let r=0;return{async start(o){const a=await t();if(o.at!==a)return{ok:!1,error:"unknown-head",head:a};const l=await n(o.fileId);if(!l)return{ok:!1,error:"no-chain"};const c=new Set(l.edges.map(([v,m])=>`${l.files[v].fileId}\0${l.files[m].fileId}`)),h=(v,m)=>{const g=l.files.find(_=>_.path===v.path);return{fileId:g.fileId,path:g.path,home:g.home,symbol:v.symbol,why:v.why,imported:m!==null&&c.has(`${m}\0${g.fileId}`),cite:{startLine:v.startLine,endLine:v.endLine,lines:g.lines.slice(v.startLine-1,v.endLine)}}},u=h(l.chain.start,null),d=[];for(const v of l.chain.hops)d.push(h(v,(d[d.length-1]??u).fileId));const f=`demo-chain${++r}`,p=xI(u,d);return s.set(f,p),{ok:!0,chainId:f,at:a,start:u,hop:Dh(p),recorded:!0}},async answer(o){const a=s.get(o.chainId),l=a&&Dh(a);if(!a||!l||l.hop!==o.hop)return{ok:!1,error:"not-found"};const c=_I(a,o.target,e);s.set(o.chainId,c.state);const h=c.correct?{ok:!0,correct:!0,step:c.step}:c.revealed?{ok:!0,correct:!1,revealed:!0,step:c.step}:{ok:!0,correct:!1,hint:c.hint};if(!oc(c.state))return{...h,next:Dh(c.state)};s.delete(o.chainId);const u=bI(c.state);return u.passed&&await i(u.cleared),{...h,done:u}}}}const kh="commet-demo.1",Pv="manifest.json",AI=[Ot.snapshot,Ot.layout,Ot.fog,Ot.drones,Ot.crew,Ot.beacons,Ot.cochange,Ot.debris,Ot.imports],Dv={[Ot.unseen]:"home",[Ot.diff]:"fileId",[Ot.droneDetail]:"key",[Ot.crewDetail]:"person",[Ot.debrisDetail]:"id",[Qi.quizStart]:"fileId",[Fg.start]:"fileId",[Qi.summary]:"person",[Qi.chainStart]:"fileId"},TI=/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}\.json$/,CI=/^(?:[a-z]_[A-Za-z0-9_-]{1,128}|star)$/;function Ri(n,t){const e=Dv[n];return e===void 0?n:`${n}?${new URLSearchParams({[e]:t??""})}`}const RI=n=>Ri(Ot.unseen,n??ly);function II(n){const t=n.indexOf("?"),e=t<0?n:n.slice(0,t);if(t<0)return AI.includes(e)?null:"is not a read route a demo can bake";const i=Dv[e];if(i===void 0)return"is not a per-item route";const s=[...new URLSearchParams(n.slice(t+1))];return s.length!==1||s[0][0]!==i?`must name exactly one ${i}`:CI.test(s[0][1])?Ri(e,s[0][1])===n?null:"is not in its canonical form":`has a ${i} that is not an id`}function LI(n){const t=[],e=n!==null&&typeof n=="object"&&!Array.isArray(n)?n:null;if(!e)throw new Error("the demo manifest is not an object");e.schemaVersion!==kh&&t.push(`schemaVersion must be "${kh}"`);const i=e.routes;if(i===null||typeof i!="object"||Array.isArray(i))t.push("routes must be an object");else{for(const[s,r]of Object.entries(i)){const o=II(s);o&&t.push(`route ${JSON.stringify(s)} ${o}`),(typeof r!="string"||!TI.test(r)||r===Pv)&&t.push(`route ${JSON.stringify(s)}: its file must be a plain .json name`)}Ot.layout in i||t.push(`routes must include ${Ot.layout}`),Ot.fog in i||t.push(`routes must include ${Ot.fog}`)}if(t.length)throw new Error(`the demo manifest is invalid: ${t.join("; ")}`);return{schemaVersion:kh,routes:i}}async function PI(n,t,e=(i,s)=>fetch(i,s)){const i=new URL(n,t);if(i.origin!==t)throw new Error("the demo data must come from this site");const s={credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"},r=async c=>{const h=new URL(c,i);if(h.origin!==t||!h.pathname.startsWith(i.pathname))throw new Error("the demo data must come from this site");const u=await e(h.href,s);if(!u.ok)throw new Error(`the demo data file ${c} answered ${u.status}`);return u.text()};let o;try{o=JSON.parse(await r(Pv))}catch(c){throw c instanceof SyntaxError?new Error("the demo manifest is not JSON"):c}const a=LI(o),l=new Map;return{routes:Object.keys(a.routes),read:c=>{const h=a.routes[c];if(h===void 0)return Promise.reject(new Error(`the demo data has no file for ${c}`));let u=l.get(h);return u||(u=r(h),u.catch(()=>l.delete(h)),l.set(h,u)),u}}}const ke="the demo data",ai=n=>new ge(`This demo has no ${n}.`,["The demo runs on invented data, and it doesn't include this part."]),Ki=n=>({ok:!1,error:"unknown-head",head:n});function DI(n){const t=k=>n.routes.includes(k),e=new Map,i=(k,nt)=>{let V=e.get(k);return V||(V=n.read(k).then(nt,rt=>{throw new ge("Some of the demo data couldn't be read.",[rt instanceof Error?rt.message:String(rt)])}),V.catch(()=>e.delete(k)),e.set(k,V)),V},s=()=>i(Ot.layout,k=>P_(k,ke)),r=()=>i(Ot.fog,k=>D_(k,ke)),o=k=>i(k,nt=>We(nt,"unseen list",ke,C_)),a=()=>n.routes.filter(k=>k.startsWith(`${Ot.unseen}?`)),l=new Map,c=new Set,h=[],u=new Map,d=[],f=new Set;let p=0,v=!1;const m=new Set,g=k=>{setTimeout(()=>{for(const nt of m)nt(k)},0)},_=k=>h.length>0||l.has(k),E=async()=>{const k=await r(),nt=_t=>({..._t,fogged:0,haze:_t.haze+_t.fogged}),V=k.planets.map(_t=>({..._t}));let rt={...k.star};if(h.length>0)V.forEach((_t,ie)=>{V[ie]={dirId:_t.dirId,...nt(_t)}}),rt=nt(rt);else for(const _t of l.values()){const ie=_t==="star"?rt:V.find(Yt=>Yt.dirId===_t);ie.fogged--,ie.haze++}const Ct=_t=>_t.state==="fogged"&&_(_t.fileId)?"haze":_t.state,ot=new Map,Pt=new Map(k.mastery.files.map(_t=>[_t.fileId,_t.weight]));for(const[_t,ie]of u){const Yt=k.files.find(sn=>sn.fileId===_t),Ae=Yt?Ct(Yt):"clear";if(Ae==="clear")continue;const ce=ie==="star"?rt:V.find(sn=>sn.dirId===ie);ce&&(ce[Ae]--,ce.clear++,ot.set(ie,(ot.get(ie)??0)+(Pt.get(_t)??0)))}const Wt=(_t,ie)=>({..._t,clearWeight:_t.clearWeight+(ot.get(ie)??0),start:_t.start.filter(Yt=>!u.has(Yt.fileId)).map(Yt=>Yt.state==="fogged"&&_(Yt.fileId)?{...Yt,state:"haze"}:Yt)});return{...k,baseline:h.at(-1)??k.baseline,charted:k.charted||c.size>0||u.size>0,files:k.files.map(_t=>u.has(_t.fileId)?{fileId:_t.fileId,state:"clear",reasons:[],since:null}:_t.state==="fogged"&&_(_t.fileId)?{fileId:_t.fileId,state:"haze",reasons:[],since:null}:_t),planets:V,star:rt,mastery:{...k.mastery,planets:k.mastery.planets.map(_t=>Wt(_t,_t.dirId)),star:Wt(k.mastery.star,"star")}}},w=async k=>{const nt=await s();if(nt.star.moonlets.some(V=>V.fileId===k))return"star";for(const V of nt.planets)if(V.surface.settlements.some(rt=>rt.fileId===k)||V.moons.some(rt=>rt.fileId===k))return V.dirId;for(const V of a()){const rt=await o(V).catch(()=>null);if(rt?.ok&&rt.files.some(Ct=>Ct.fileId===k))return rt.home??"star"}return null},T=async k=>{for(const V of a()){const rt=await o(V).catch(()=>null),Ct=rt?.ok?rt.files.find(ot=>ot.fileId===k):void 0;if(Ct)return Ct.path}const nt=[...t(Ot.cochange)?(await x().catch(()=>null))?.files??[]:[],...t(Ot.beacons)?(await y().catch(()=>null))?.beacons??[]:[]].find(V=>V.fileId===k);return nt?nt.path:t(Ot.snapshot)?(await R().catch(()=>null))?.files.find(V=>V.id===k)?.path??null:null},M=async()=>(await s()).source.head,x=()=>i(Ot.cochange,k=>U_(k,ke)),y=()=>i(Ot.beacons,k=>F_(k,ke)),R=()=>i(Ot.snapshot,k=>z_(k,ke)),C=async()=>{if(!t(Ot.beacons))throw ai("beacons");const k=await y();return{...k,beacons:[...k.beacons.filter(nt=>!f.has(nt.fileId)),...d]}},I=async k=>{const nt=await M();if(k.at!==nt)return Ki(nt);if(k.kind==="baseline")h.push(k.at);else if(k.kind==="baseline-undo"){if(h.length===0)return{ok:!1,error:(await r()).baseline===null?"no baseline to undo":"the demo can't undo the baseline its invented data starts with"};h.pop()}else{const V=(await r()).files.find(rt=>rt.fileId===k.fileId);if(!V)return{ok:!1,error:"no such file at that head"};if(V.state==="fogged"&&!l.has(V.fileId)){const rt=await w(V.fileId);if(rt===null)return{ok:!1,error:"the demo data doesn't say where this file is"};l.set(V.fileId,rt)}c.add(V.fileId)}return p++,g({type:"fog",head:nt}),{ok:!0,fog:await E()}},L=async k=>{if(!t(Ot.beacons))throw ai("beacons");const nt=await M();if(k.at!==nt)return Ki(nt);const V=hd(k.text);if(V)return{ok:!1,error:V};if(!(await r()).files.some(Pt=>Pt.fileId===k.fileId))return{ok:!1,error:"no such file at that head"};const[rt,Ct]=await Promise.all([w(k.fileId),T(k.fileId)]);if(rt===null||Ct===null)return{ok:!1,error:"the demo data doesn't say where this file is"};const ot=d.findIndex(Pt=>Pt.fileId===k.fileId);return ot>=0&&d.splice(ot,1),f.add(k.fileId),d.push({fileId:k.fileId,path:Ct,home:rt,at:k.at,text:k.text}),p++,g({type:"beacons",head:nt}),{ok:!0,beacons:await C()}},D=async(k,nt)=>{const V=await E();if(nt!==V.head)return Ki(V.head);const rt=k===null?V.star:V.planets.find(Wt=>Wt.dirId===k);if(!rt)return{ok:!1,error:"no-such-home"};const Ct=RI(k);if(!t(Ct)){if(rt.fogged===0)return{ok:!0,at:nt,home:k,files:[]};throw ai("review list for this planet")}const ot=await o(Ct);if(!ot.ok)throw new ge(`The unseen list from ${ke} is a refusal.`);const Pt=ot.files.filter(Wt=>!_(Wt.fileId));return{ok:!0,at:nt,home:k,files:Pt}},P=async(k,nt)=>{const V=await E();if(nt!==V.head)return Ki(V.head);const rt=V.files.find(ot=>ot.fileId===k);if(!rt)return{ok:!1,error:"no-such-file"};if(rt.state!=="fogged")return{ok:!0,fileId:k,at:nt,since:null,base:null,sections:[],truncated:!1,shownLines:0};const Ct=Ri(Ot.diff,k);if(!t(Ct))throw ai("diff for this file");return i(Ct,ot=>We(ot,"diff",ke,R_))},B=async()=>{if(!t(Ot.cochange))throw ai("co-change data");const k=await x(),nt=k.flags.filter(V=>h.length===0&&!c.has(V.fileId));return{...k,flags:nt,dismissed:k.dismissed+k.flags.length-nt.length}},H=n.routes.filter(k=>k.startsWith(`${Qi.quizStart}?`)),z=async k=>{const nt=Ri(Qi.quizStart,k);return t(nt)?i(nt,V=>We(V,"recorded quiz",ke,pg)):null},et=H.length===0?void 0:gI(z,async()=>(await Promise.all(H.map(k=>i(k,nt=>We(nt,"recorded quiz",ke,pg))))).map(k=>k.path).sort(),M,async k=>{const nt=await w(k);nt!==null&&(u.set(k,nt),p++,g({type:"fog",head:await M()}))}),X=n.routes.filter(k=>k.startsWith(`${Fg.start}?`)),q=async k=>{const nt=await w(k);nt!==null&&(u.set(k,nt),p++,g({type:"fog",head:await M()}))},Z=async k=>{const nt=await s(),V=k===null?null:nt.planets.find(ot=>ot.dirId===k),rt=V?[...V.surface.settlements.map(ot=>ot.fileId),...V.moons.map(ot=>ot.fileId)]:k===null?nt.star.moonlets.map(ot=>ot.fileId):[],Ct=t(Ot.snapshot)?new Map((await R()).files.map(ot=>[ot.id,ot.path])):new Map;return rt.flatMap(ot=>{const Pt=Ct.get(ot);return Pt?[{fileId:ot,path:Pt}]:[]}).sort((ot,Pt)=>ot.path<Pt.path?-1:ot.path>Pt.path?1:0)},dt=X.length===0?void 0:lI(async()=>i(X[0],k=>We(k,"recorded drill",ke,aI)),w,Z,M,q),Mt=n.routes.filter(k=>k.startsWith(`${Qi.chainStart}?`)),K=new Map,lt=Mt.length===0?void 0:EI(async k=>{for(const V of(await s()).planets)K.set(V.dirId,V.path);const nt=Ri(Qi.chainStart,k);return t(nt)?i(nt,V=>We(V,"recorded chain",ke,MI)):null},M,k=>k==="star"?"the star":K.get(k)??"its planet",async k=>{for(const nt of k){const V=await w(nt);V!==null&&u.set(nt,V)}p++,g({type:"fog",head:await M()})});return{wrote:()=>p>0,...et?{quiz:et}:{},...dt?{drill:dt}:{},...lt?{chain:lt}:{},layout:s,fog:E,drones:async()=>{if(!t(Ot.drones))throw ai("agent sessions");return i(Ot.drones,k=>N_(k,ke))},droneDetail:async(k,nt)=>{const V=await M();if(nt!==V)return Ki(V);const rt=Ri(Ot.droneDetail,k);return t(rt)?i(rt,Ct=>We(Ct,"session detail",ke,Zy)):{ok:!1,error:"no-such-session"}},crew:async()=>{if(!t(Ot.crew))throw ai("crew");return i(Ot.crew,k=>k_(k,ke))},crewDetail:async(k,nt)=>{const V=await M();if(nt!==V)return Ki(V);const rt=Ri(Ot.crewDetail,k);return t(rt)?i(rt,Ct=>We(Ct,"crew detail",ke,Ny)):{ok:!1,error:"no-such-person"}},summary:async(k,nt)=>{const V=await M();if(nt!==V)return Ki(V);const rt=Ri(Qi.summary,k);if(!t(rt))return{ok:!1,error:"not-found"};const Ct=await i(rt,ot=>We(ot,"summary",ke,Oy));return Ct.ok?{...Ct,recorded:!0}:Ct},debris:async()=>{if(!t(Ot.debris))throw ai("debris");return i(Ot.debris,k=>O_(k,ke))},debrisDetail:async(k,nt)=>{const V=await M();if(nt!==V)return Ki(V);const rt=Ri(Ot.debrisDetail,k);return t(rt)?i(rt,Ct=>We(Ct,"debris detail",ke,Xy)):{ok:!1,error:"no-such-item"}},unseen:D,diff:P,chart:I,beacons:C,beacon:L,cochange:B,imports:async()=>{if(!t(Ot.imports))throw ai("import data");return i(Ot.imports,k=>B_(k,ke))},files:async()=>{if(!t(Ot.snapshot))throw ai("file list");return R()},tour:async()=>({schemaVersion:Yf,seen:v}),tourSeen:async()=>(v=!0,{schemaVersion:Yf,seen:!0}),follow(k){return m.add(k),()=>{m.delete(k)}}}}function NI(){const n=It("demo-title"),t=It("demo-play");return t.focus({preventScroll:!0}),new Promise(e=>{t.addEventListener("click",()=>{n.hidden=!0,e()},{once:!0})})}function kI(){It("demo-badge").hidden=!1}const Hn=pt.world,FI={W:Hn.cloud[3],C:Hn.cloud[1],S:Hn.cloud[0],a:Hn.ice[0],b:Hn.ice[1],c:Hn.ice[2],d:Hn.ice[4],r:Hn.stars[0],m:Hn.stars[1],h:Hn.stars[2],x:Hn.space};function ed(n){const t=n[0].length,e=n.flatMap(i=>{if(i.length!==t)throw new Error("wordmark rows differ in length");return[...i].map(s=>s==="."?null:FI[s]??null)});return{w:t,h:n.length,px:e}}const OI=["................................................................................","................................................................................","..................................ddcc..........................................","................................dddddccb........................................","...............................dddddcccba.......................................","...............................dddddcccbbS......................................","..............................dddddcccbbaa......................................","..............................ddddccccbbaar.....................................","..............................cccccccbbaaarr....................................","..............................ccccccbbbaaarrr...................................","...............................ccbbbbaaaaSSrrr..................................","...............................bbbbbaaaaaS..rrr.................................","................................aaaaaaaarr...rrrr...............................",".................................SaaaaSSrrr...Srrr..............................","...................................rrrS..rrhh...rrr.............................","....................................rrr...hhhm...rrr............................",".....................................rrr..hhmmS...rrS...........................","......................................rrr..mmrr....SS...........................",".......................................rrS..Srrr................................","........................................rr....rrr...............................","........................................rrr....rrmm.............................",".........................................rrr....mmmr............................","..........................................rrr...mmrrS...........................","...........................................rrS...rrrr...........................","............................................SS....Srrr..........................","....................................................rrS.........................",".....................................................SS.........................","................................................................................","................................................................................","................................................................................","................................................................................","................................................................................","................................................................................",".........................................................................WWW....",".........................................................................WWWS...",".........................................................................WWWS...","..WWWWWW......WWWWWWW......WWWWW.WWWWW......WWWWW.WWWWW......WWWWWWW....WWWWWW..",".WWWWWWWW....WWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWW...WWWWWWS.","WWWSSSSWWS..WWWSSSSSWWW..WWWSSSWWWSSSWWW..WWWSSSWWWSSSWWW..WWWSSSSSWWW...WWWSSS.","WWWS....SS..WWWS....WWCS.WWWS..WWWS..WWCS.WWWS..WWWS..WWCS.WWWWWWWWWWCS..WWWS...","WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWWWWWWCCCS..WWWS...","WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWSSSSSSSSS..WWWS...","WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WWCS...","WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WCCS...","WCCS...CC...WCCS....CCCS.WCCS..CCCS..CCCS.WCCS..CCCS..CCCS.WCCS....CC....CCCS...",".CCCCCCCCS...CCCCCCCCCSS.CCCS..CCCS..CCCS.CCCS..CCCS..CCCS..CCCCCCCCCS....CCCCC.","..CCCCCCSS....CCCCCCCSS..CCCS..CCCS..CCCS.CCCS..CCCS..CCCS...CCCCCCCSS.....CCCCS","...SSSSSS......SSSSSSS....SSS...SSS...SSS..SSS...SSS...SSS....SSSSSSS.......SSSS"],UI=["................................................................................................................","................................................................................................................","......ddcc......................................................................................................","....dddddccb....................................................................................................","...dddddcccba...................................................................................................","...dddddcccbbS..................................................................................................","..dddddcccbbaa..................................................................................................","..ddddccccbbaar.................................................................................................","..cccccccbbaaarr................................................................................................","..ccccccbbbaaarrr...............................................................................................","...ccbbbbaaaaSSrrr..............................................................................................","...bbbbbaaaaaS..rrr.............................................................................................","....aaaaaaaarr...rrrr...........................................................................................",".....SaaaaSSrrr...Srrr...................................................................................WWW....",".......rrrS..rrhh...rrr..................................................................................WWWS...","........rrr...hhhm...rrr.................................................................................WWWS...",".........rrr..hhmmS...rrS.........WWWWWW......WWWWWWW......WWWWW.WWWWW......WWWWW.WWWWW......WWWWWWW....WWWWWW..","..........rrr..mmrr....SS........WWWWWWWW....WWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWW...WWWWWWS.","...........rrS..Srrr............WWWSSSSWWS..WWWSSSSSWWW..WWWSSSWWWSSSWWW..WWWSSSWWWSSSWWW..WWWSSSSSWWW...WWWSSS.","............rr....rrr...........WWWS....SS..WWWS....WWCS.WWWS..WWWS..WWCS.WWWS..WWWS..WWCS.WWWWWWWWWWCS..WWWS...","............rrr....rrmm.........WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWWWWWWCCCS..WWWS...",".............rrr....mmmr........WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWSSSSSSSSS..WWWS...","..............rrr...mmrrS.......WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WWCS...","...............rrS...rrrr.......WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WCCS...","................SS....Srrr......WCCS...CC...WCCS....CCCS.WCCS..CCCS..CCCS.WCCS..CCCS..CCCS.WCCS....CC....CCCS...","........................rrS......CCCCCCCCS...CCCCCCCCCSS.CCCS..CCCS..CCCS.CCCS..CCCS..CCCS..CCCCCCCCCS....CCCCC.",".........................SS.......CCCCCCSS....CCCCCCCSS..CCCS..CCCS..CCCS.CCCS..CCCS..CCCS...CCCCCCCSS.....CCCCS","...................................SSSSSS......SSSSSSS....SSS...SSS...SSS..SSS...SSS...SSS....SSSSSSS.......SSSS","................................................................................................................"],BI=[".xxxxxxxxxxxxxx.","xxxxxxxxxxxxxxxx","xxxxddcxxxxxxxxx","xxxdddcbrxxxxxxx","xxdddccbarxxxxxx","xxcdccbbarrxxxxx","xxcccbbaarrrxxxx","xxxbbbaarxrrxxxx","xxxraaarrrxxxxxx","xxxxrrrxrhmxxxxx","xxxxxrrrxmmrxxxx","xxxxxxrrxxrrrxxx","xxxxxxxxxxxrrxxx","xxxxxxxxxxxxxxxx","xxxxxxxxxxxxxxxx",".xxxxxxxxxxxxxx."],$a={stacked:ed(OI),side:ed(UI)};ed(BI);function zI(n){return n.stackedScrolls&&n.sideWidth<=n.room?"side":"stacked"}const gg=(n,t)=>Math.round(n/t)*t;function WI(n,t,e){const i=ei.default,s=Io(i),r=w0(s,i,Math.floor(n*e),Math.floor(t*e));return{k:r,left:(n-s*r/e)/2,top:(t-i*r/e)/2,width:s*r,height:i*r}}function $I(n,t){const e=hx(n),i=e.w+2,s=Ws+2,r=Array.from({length:i*s},(o,a)=>a<i*(e.h+1)?Kt.space:null);for(let o=0;o<e.h;o++)for(let a=0;a<e.w;a++)e.bits[o*e.w+a]===1&&(r[(o+1)*i+a+1]=t);return{w:i,h:s,px:r}}const Ga=()=>devicePixelRatio||1,GI=(n,t)=>Math.max(Math.round(2*t),dx(n)),HI=(n,t=Br(n))=>n*Math.max(1,Math.floor(t/n));function VI(n,t,e,i,s){for(let r=0;r<t.h;r++)for(let o=0;o<t.w;){const a=t.px[r*t.w+o];let l=o+1;for(;l<t.w&&t.px[r*t.w+l]===a;)l++;a&&(n.fillStyle=a,n.fillRect(e+o*s,i+r*s,(l-o)*s,s)),o=l}}class XI{constructor(t){this.grid=t,this.card=this.title.querySelector(".card"),this.layer.id="title-pixels",this.layer.setAttribute("aria-hidden","true"),this.title.append(this.layer),this.ctx=this.layer.getContext("2d"),this.card.addEventListener("scroll",()=>this.draw(),{passive:!0});const e=typeof ResizeObserver>"u"?null:new ResizeObserver(()=>this.paint());this.observer=e;const i=s=>{s!==this.name&&e?.observe(s)};for(const s of this.card.children)i(s);this.added=typeof MutationObserver>"u"?null:new MutationObserver(s=>{for(const r of s)for(const o of r.addedNodes)o instanceof Element&&i(o);this.paint()}),this.added?.observe(this.card,{childList:!0})}grid;title=It("demo-title");card;layer=document.createElement("canvas");ctx;name=It("demo-name");slots=[];observer;added;lockup="stacked";paint(){const{k:t}=this.grid(),e=Ga();this.card.style.setProperty("--title-px",`${t/e}px`);const i=[...this.card.querySelectorAll(".bitmap-host[data-scale]")];this.slots=[];for(const l of i){if(l.querySelector(":scope > .title-slot")?.remove(),zr())continue;const c=l.dataset.scale==="scene"?HI(t):Br(GI(t,e)),h=$I(l.dataset.text??"",_d(l.classList.contains("accent")?Kt.accent:Kt.ink));this.slots.push({el:this.slot(l,h,c,!0),mark:h,px:c})}const s=this.slot(this.name,$a.stacked,t,!1),r=this.card.scrollHeight>this.card.clientHeight,o=getComputedStyle(this.card),a=this.card.clientWidth-parseFloat(o.paddingLeft)-parseFloat(o.paddingRight);this.lockup=zI({stackedScrolls:r,sideWidth:$a.side.w*t/e,room:a}),this.lockup==="side"&&this.slot(this.name,$a.side,t,!1),this.name.dataset.lockup=this.lockup,this.slots.push({el:this.name.querySelector(":scope > .title-slot")??s,mark:$a[this.lockup],px:t}),this.draw()}draw(){const t=this.grid(),e=Ga(),i=this.ctx;if(this.layer.width!==t.width&&(this.layer.width=t.width),this.layer.height!==t.height&&(this.layer.height=t.height),this.layer.style.left=`${t.left}px`,this.layer.style.top=`${t.top}px`,this.layer.style.width=`${t.width/e}px`,this.layer.style.height=`${t.height/e}px`,!i)return;i.clearRect(0,0,t.width,t.height);const s=this.card.getBoundingClientRect();i.save(),i.beginPath(),i.rect((s.left+this.card.clientLeft-t.left)*e,(s.top+this.card.clientTop-t.top)*e,this.card.clientWidth*e,this.card.clientHeight*e),i.clip();for(const r of this.slots){const o=r.el.getBoundingClientRect();VI(i,r.mark,gg((o.left-t.left)*e,t.k),gg((o.top-t.top)*e,t.k),r.px)}i.restore()}slot(t,e,i,s){t.querySelector(":scope > .title-slot")?.remove();const r=document.createElement("span");return r.className="title-slot",r.setAttribute("aria-hidden","true"),r.style.width=`${e.w*i/Ga()}px`,r.style.height=`${e.h*i/Ga()}px`,s?t.prepend(r):t.append(r),r}stop(){this.observer?.disconnect(),this.added?.disconnect()}}function xg(n,t,e,i,s,r,o){const a=f=>{const p=Ge(n,f.centre);return p?{depth:p.depth,x:(p.x+1)/2*i,y:(1-p.y)/2*s,r:Rn(f.radius,p.depth,Re(n))*(s/2)}:null},l=t.map(a),c=[...l,...e.map(f=>f.flat?null:a(f))],h=e.flatMap(f=>{const p=f.flat?Ge(n,f.centre):null;return p?[{o:f,depth:p.depth}]:[]}),u=(f,p)=>({x:f/i*2-1,y:1-p/s*2}),d=[];return l.forEach((f,p)=>{if(!f||f.x<-f.r||f.x>i+f.r||f.y<-f.r||f.y>s+f.r)return;const v=f.y+f.r+r,m=(_,E)=>_!==null&&E!==p&&_.depth<f.depth&&(Math.hypot(_.x-f.x,_.y-f.y)<_.r||Math.hypot(_.x-f.x,_.y-v)<_.r),g=_=>_.depth<f.depth&&(Yh(n,u(f.x,f.y),_.o)<1/0||Yh(n,u(f.x,v),_.o)<1/0);!c.some(m)&&!h.some(g)&&d.push({i:p,x:f.x,y:v,depth:f.depth})}),d.sort((f,p)=>f.depth-p.depth||f.i-p.i),d.slice(0,Math.max(0,o)).map(({i:f,x:p,y:v})=>({i:f,x:p,y:v}))}const qI=(n,t)=>Math.max(0,Math.min(n.x+n.w,t.x+t.w)-Math.max(n.x,t.x))*Math.max(0,Math.min(n.y+n.h,t.y+t.h)-Math.max(n.y,t.y));function YI(n,t,e,i,s){const r=(c,h,u)=>Math.max(0,Math.min(c,u-h)),o=[n.x,...t.flatMap(c=>[c.x-s-n.w,c.x+c.w+s])].map(c=>r(c,n.w,e)),a=[n.y,...t.flatMap(c=>[c.y-s-n.h,c.y+c.h+s])].map(c=>r(c,n.h,i));let l={dx:0,dy:0,covered:1/0,moved:1/0};for(const c of o)for(const h of a){const u=t.reduce((f,p)=>f+qI({...n,x:c,y:h},p),0),d=Math.hypot(c-n.x,h-n.y);(u<l.covered||u===l.covered&&d<l.moved)&&(l={dx:c-n.x,dy:h-n.y,covered:u,moved:d})}return{dx:l.dx,dy:l.dy}}const KI=4,Nv=(n,t)=>t.strengthMilli-n.strengthMilli||(n.file.fileId<t.file.fileId?-1:n.file.fileId>t.file.fileId?1:0);function vg(n,t){const e=new Map;t.planets.forEach((c,h)=>{for(const u of c.surface.settlements)e.set(u.fileId,{spot:{body:h,moon:null},testOf:null});c.moons.forEach((u,d)=>e.set(u.fileId,{spot:{body:h,moon:d},testOf:u.testOf}))});for(const c of t.star.moonlets)e.set(c.fileId,{spot:{body:-1,moon:null},testOf:null});const i=new Map(t.planets.map((c,h)=>[c.dirId,h])),s=new Map;for(const c of n.files){const h=e.get(c.fileId),u=c.home==="star"?-1:i.get(c.home),d=h?.spot??(u===void 0?null:{body:u,moon:null});s.set(c.fileId,{fileId:c.fileId,path:c.path,spot:d,testOf:h?.testOf??null})}const r=new Map,o=(c,h,u)=>{const d=s.get(h),f=r.get(c);f?f.push({file:d,strengthMilli:u}):r.set(c,[{file:d,strengthMilli:u}])};for(const c of n.links)o(c.a,c.b,c.strengthMilli),o(c.b,c.a,c.strengthMilli);for(const c of r.values())c.sort(Nv);const a=[];let l=0;for(const c of n.flags){const h=s.get(c.fileId),u=s.get(c.with);if(!h.spot){l++;continue}a.push({file:h,with:u,strengthMilli:c.strengthMilli,test:h.spot.moon!==null&&h.testOf===u.fileId})}return{files:s,partners:r,flags:a,unplacedFlags:l}}function ZI(n,t,e){return t!==null?{planet:t,file:e}:e!==null&&n?.files.get(e)?.spot?.body===-1?{planet:-1,file:e}:null}const yg=()=>({lines:[],named:[],tests:[],byFile:!1});function kv(n,t){if(!n||!t)return yg();const e=t.planet,i=yg(),s=new Set,r=new Map,o=(l,c)=>{const h=l.spot.body,u=r.get(h);u?u.files.push(l):r.set(h,{body:h,strengthMilli:c,step:M0(c),files:[l]})},a=t.file===null?null:n.files.get(t.file);if(a&&a.spot?.body===e){for(const{file:l,strengthMilli:c}of(n.partners.get(a.fileId)??[]).slice(0,Cb.cap))!l.spot||l.spot.body===e&&l.spot.moon===null?i.named.push(l):l.spot.body===e?s.add(l):o(l,c);i.lines=[...r.values()],i.byFile=!0}else{const l=[];for(const c of n.files.values())if(c.spot?.body===e)for(const{file:h,strengthMilli:u}of n.partners.get(c.fileId)??[])h.spot&&(h.spot.body!==e?l.push({g:h,strengthMilli:u}):h.spot.moon!==null&&c.spot.moon===null&&s.add(h));l.sort((c,h)=>Nv({file:c.g,strengthMilli:c.strengthMilli},{file:h.g,strengthMilli:h.strengthMilli}));for(const{g:c,strengthMilli:h}of l)r.get(c.spot.body)?.files.includes(c)||o(c,h);i.lines=[...r.values()].sort((c,h)=>h.strengthMilli-c.strengthMilli||c.body-h.body).slice(0,KI)}return i.tests=[...s].sort((l,c)=>l.fileId<c.fileId?-1:1),i}const JI=(n,t)=>!!t&&(t.planet===n.file.spot?.body||t.planet===n.with.spot?.body||t.file===n.file.fileId||t.file===n.with.fileId),nd=n=>n.test?[n.with.path,"tests usually change with this"]:[n.file.path,`usually changes with ${n.with.path}`],Ha=n=>n.split("/").slice(-2).join("/"),jI=["weak","mid","strong"];function QI(n,t,e,i=0){if(!n)return[];const s=c=>c<0?"the star":t.planets[c]?.path??"a planet",r=[],o=kv(n,e),a=[...o.lines.map(c=>`${o.byFile?c.files.map(h=>h.path).join(", "):s(c.body)} (${jI[c.step]})`),...o.named.map(c=>c.path),...o.tests.length?["its tests"]:[]];a.length&&r.push(`usually changes with ${a.join(", ")}`);for(const c of n.flags)r.push(`missing pair: ${nd(c).join(": ")}`);const l=n.unplacedFlags;return l>0&&r.push(`${l} missing ${l===1?"pair":"pairs"} not drawn`),i>0&&r.push(`${i} missing ${i===1?"pair":"pairs"} charted`),r}function tL(n,t){const e=Ni(t,os.starChurn),i=Math.cos(e),s=Math.sin(e),r=hp(n[0]*1.7,n[1]*1.7+i*.55,s*.55),o=hp(n[0]*4.2+s*.35,n[1]*4.2+i*.35,3);return Math.min(Kn.halo+Kn.lump*r+Kn.grain*o,Kn.reach)}const Fv=(n,t)=>[{centre:[0,0,0],radius:n},{centre:[0,0,0],radius:n*Kn.reach,flat:!0,edge:e=>n*tL(e,t)}];function Ov(n,t=1){const e=[];if(n.length===0)return e;e.push({x:n[0].x,y:n[0].y,s:0});let i=0,s=t;for(let r=1;r<n.length;r++){const o=n[r-1],a=n[r],l=Math.hypot(a.x-o.x,a.y-o.y);for(;l>0&&s<=i+l;){const c=(s-i)/l;e.push({x:o.x+(a.x-o.x)*c,y:o.y+(a.y-o.y)*c,s}),s+=t}i+=l}return e}const Uv=(n,t,e)=>[Math.round(n-e/2),Math.round(t-e/2)];function eL(n,t,e,i,s,r){const[o,a]=Uv(i,s,r);if(o<0||a<0||o+r>t||a+r>e)return!1;for(let l=0;l<r;l++)for(let c=0;c<r;c++)if(n[(a+l)*t+o+c])return!1;return!0}function Bv(n,t,e,i,s,r,o,a){if(!eL(t,e,i,s,r,o))return!1;const[l,c]=Uv(s,r,o);for(let h=0;h<o;h++)n.fill(a,(c+h)*e+l,(c+h)*e+l+o);return!0}function zv(n,t,e,i=1.5){const s=(a,l)=>!l||Math.hypot(a.x-l.x,a.y-l.y)>l.r+i;let r=null,o=0;for(const a of n)s(a,t)&&s(a,e)&&(r??=a.s,o=a.s);return r===null||o-r<2?null:[r,o]}const nL=n=>1-(1-n)**3,_g={dur:.7,stagger:.1};function iL(n,t,e=!1){if(e)return n>=0?1:0;const i=(n-t*_g.stagger)/_g.dur;return i<=0?0:i>=1?1:nL(i)}function sL(n,t,e,i,s,r,o,a,l=1){if(!r||l<=0)return 0;const[c,h]=r,u=c+l*(h-c);let d=0;for(const f of s)f.s<c||f.s>u||Bv(n,t,e,i,f.x,f.y,o,a)&&d++;return d}function rL(n,t,e,i,s,r,o,a=1){if(!r||a<=0)return 0;const[l,c]=r,h=c-l,u=l+a*h;let d=0;for(let f=0;f<o.n;f++){const p=l+((o.u+f/o.n)%1+1)%1*h;for(const v of s)v.s>p||v.s<=p-o.len||v.s<l||v.s>u||Bv(n,t,e,i,v.x,v.y,o.w,p-v.s<o.headLen?o.head:o.tail)&&d++}return d}function oL(n,t,e,i){const s=new Set(i),r=new Uint8Array(t*e);for(let o=0;o<t*e;o++)r[o]=s.has(n[4*o]<<16|n[4*o+1]<<8|n[4*o+2])?0:1;return r}const aL=n=>parseInt(n.slice(1),16);function lL(n,t,e,i=1){const s=new Uint8Array(t*e);for(let r=0;r<e;r++)for(let o=0;o<t;o++)if(n[r*t+o])for(let a=Math.max(0,r-i);a<=Math.min(e-1,r+i);a++)s.fill(1,a*t+Math.max(0,o-i),a*t+Math.min(t-1,o+i)+1);return s}function Va(n,t,e,i,s=1){const r=Math.max(0,Math.floor(i.x)-s),o=Math.max(0,Math.floor(i.y)-s),a=Math.min(t,Math.ceil(i.x+i.w)+s),l=Math.min(e,Math.ceil(i.y+i.h)+s);for(let c=o;c<l;c++)a>r&&n.fill(1,c*t+r,c*t+a)}function Fh(n,t,e,i,s,r,o){i.forEach((a,l)=>[...a].forEach((c,h)=>{const u=s+h,d=r+l;c!=="."&&u>=0&&d>=0&&u<t&&d<e&&(n[d*t+u]=o[c])}))}function Wv(n,t,e,i,s,r){const o=t.x-n.x,a=t.y-n.y;let l=0,c=1;const h=[[-o,n.x-e],[o,s-n.x],[-a,n.y-i],[a,r-n.y]];for(const[u,d]of h){if(u===0){if(d<0)return null;continue}const f=d/u;if(u<0){if(f>c)return null;f>l&&(l=f)}else{if(f<l)return null;f<c&&(c=f)}}return[{x:n.x+l*o,y:n.y+l*a},{x:n.x+c*o,y:n.y+c*a}]}const Is={rail:1,tail:2,head:3,flagDot:4,flagRing:5},[cL,hL,uL]=pt.world.stars,dL=[null,cL,hL,uL,pt.accent.teal[2],pt.accent.teal[3]],fL=[pt.world.space,...pt.world.stars].map(aL),lr={w:2,len:6,headLen:2,seconds:3,stagger:.17},pL=[1,2,3],id=[".......RRRR.",".##...RRRRRR","######RR..RR","######RR..RR",".##...RRRRRR",".......RRRR."],mL={"#":Is.flagDot,R:Is.flagRing},Oh=2,sd=["R","R"],$v={right:["A...","AA..","AAA.","AAAA","AAA.","AA..","A..."],left:["...A","..AA",".AAA","AAAA",".AAA","..AA","...A"],top:["...A...","..AAA..",".AAAAA.","AAAAAAA"],bottom:["AAAAAAA",".AAAAA.","..AAA..","...A..."]},gL={A:Is.tail},Zi=2,xL=3,Er=(n,t,e)=>t<0?[0,0,0]:jn(n.planets[t],e),Gv=(n,t)=>t<0?n.star.radius:n.planets[t].radius;function rd(n,t,e,i){const s=Ge(n,t);return s&&{x:(s.x+1)/2*e,y:(1-s.y)/2*i,depth:s.depth}}function vl(n,t,e,i,s){const r=rd(n,t,i,s);return r&&{...r,r:Rn(e,r.depth,Re(n))*(s/2)}}function vL(n,t,e,i){const s=n.planets.map(a=>({centre:jn(a,e),radius:a.radius}));if(i>=0){const a=Ge(t,s[i].centre);return!a||yr(t,a,s,Fv(n.star.radius,e),0)!==i}const r=Ge(t,[0,0,0]);if(!r)return!0;const o=yr(t,r,s,[],0);return o!==null&&(Ge(t,s[o].centre)?.depth??1/0)<r.depth}const Uh=(n,t,e)=>n.x+n.r<0||n.x-n.r>t||n.y+n.r<0||n.y-n.r>e;function Hv(n,t,e,i,s){const r=rd(n,e,i,s);if(r)return r;const o=Bi(n.yaw,n.pitch).fwd,a=us(n),l=dn(_n(t,a),o),c=dn(_n(e,a),o);if(l<=4*Tr||l===c)return null;const h=(l-4*Tr)/(l-c);return rd(n,fn(t,[(e[0]-t[0])*h,(e[1]-t[1])*h,(e[2]-t[2])*h]),i,s)}function yL(n,t,e){return[...[[n.x,"left"],[t-n.x,"right"],[n.y,"top"],[e-n.y,"bottom"]]].sort((s,r)=>s[0]-r[0])[0][1]}function _L(n,t,e,i){const s=$v[t],r=s[0].length,o=s.length,a=c=>Math.min(Math.max(Math.round(c),Zi),e-Zi-r),l=c=>Math.min(Math.max(Math.round(c),Zi),i-Zi-o);return t==="left"?{x:Zi,y:l(n.y-o/2),w:r,h:o}:t==="right"?{x:e-Zi-r,y:l(n.y-o/2),w:r,h:o}:t==="top"?{x:a(n.x-r/2),y:Zi,w:r,h:o}:{x:a(n.x-r/2),y:i-Zi-o,w:r,h:o}}function bL(n){const{model:t,index:e,focus:i,frame:s,pose:r,W:o,H:a}=n,l={focus:i,lines:[],arrows:[],flags:[],ticks:[],named:[],tests:!1,byFile:!1};if(!e)return l;const c=T=>vl(r,Er(t,T,s),Gv(t,T),o,a),h=T=>{const M=t.planets[T.spot.body],x=jn(M,s),y=vl(r,fn(x,zl(M.moons[T.spot.moon],s)),Ho,o,a),R=vl(r,x,M.radius,o,a);return!y||R&&y.depth>R.depth&&Math.hypot(y.x-R.x,y.y-R.y)<R.r?null:y},u=T=>{const M=h(T);M&&!Uh(M,o,a)&&l.ticks.push({x:Math.round(M.x),y:Math.round(M.y-M.r)-1-sd.length})},d=kv(e,i);l.named=d.named,l.tests=d.tests.length>0,l.byFile=d.byFile;for(const T of d.tests)u(T);const f=i?c(i.planet):null;if(i&&f){const T=Er(t,i.planet,s);d.lines.forEach((M,x)=>{const y=c(M.body),R=Hv(r,T,Er(t,M.body,s),o,a);if(!R)return;const C=Wv(f,R,0,0,o,a),I=!y||Uh(y,o,a);if(C){const L=Ov(C,1);l.lines.push({body:M.body,rank:x,step:M.step,strengthMilli:M.strengthMilli,files:M.files,samples:L,span:zv(L,f,y)})}if(I){const L=C?C[1]:R,D=yL(L,o,a);l.arrows.push({body:M.body,files:M.files,edge:D,box:_L(L,D,o,a)})}})}const p=(T,M)=>M.strengthMilli-T.strengthMilli||(T.file.fileId<M.file.fileId?-1:1),v=new Map;for(const T of e.flags){const M=T.file.spot.body;v.set(M,[...v.get(M)??[],T]),T.file.spot.moon!==null&&u(T.file)}const m=e.flags.filter(T=>JI(T,i)).sort(p),g=new Set(m.slice(0,xL)),_=m[g.size-1],E=id[0].length,w=id.length;for(const[T,M]of[...v].sort((x,y)=>x[0]-y[0])){const x=c(T);if(!x||Uh(x,o,a)||vL(t,r,s,T))continue;const y=[...M].sort(p),R=y.filter(L=>g.has(L)).flatMap(nd);_&&y.includes(_)&&m.length>g.size&&R.push(`+${m.length-g.size} more`);const C=x.x+x.r+Oh+E+2+Math.max(...y.flatMap(nd).map(n.textW))+1<=o,I={x:Math.round(C?x.x+x.r+Oh:x.x-x.r-Oh-E),y:Math.round(x.y-w/2),w:E,h:w};l.flags.push({body:T,flags:y,box:I,right:C,text:R,show:R.length>0})}return l}const SL=n=>n.lines.length>0||n.arrows.length>0||n.flags.length>0||n.ticks.length>0;function wL(n,t){if(!SL(n))return null;const{W:e,H:i}=t,s=new Uint8Array(e*i);if(n.lines.length>0){const r=lL(oL(t.pixels(),e,i,fL),e,i,1);for(const c of t.labels)Va(r,e,i,c,1);for(const c of n.flags)Va(r,e,i,c.box,1);for(const c of n.arrows)Va(r,e,i,c.box,1);for(const c of n.ticks)Va(r,e,i,{x:c.x,y:c.y,w:1,h:sd.length},1);const o=[...n.lines].sort((c,h)=>c.strengthMilli-h.strengthMilli||h.rank-c.rank),a=new Map(o.map(c=>[c,iL(t.since,c.rank,t.reduced)]));for(const c of o)sL(s,r,e,i,c.samples,c.span,lr.w,Is.rail,a.get(c));const l=Bn(t.frame)*(Ui/lr.seconds);for(const c of o)rL(s,r,e,i,c.samples,c.span,{w:lr.w,n:pL[c.step],u:l+c.rank*lr.stagger,len:lr.len,headLen:lr.headLen,head:Is.head,tail:Is.tail},a.get(c))}for(const r of n.flags)Fh(s,e,i,id,r.box.x,r.box.y,mL);for(const r of n.arrows)Fh(s,e,i,$v[r.edge],r.box.x,r.box.y,gL);for(const r of n.ticks)Fh(s,e,i,sd,r.x,r.y,{R:Is.flagRing});return s}function ML(n){const{model:t,bodies:e,frame:i,pose:s,W:r,H:o}=n,a=c=>vl(s,Er(t,c,i),Gv(t,c),r,o),l=[];for(let c=1;c<e.length;c++){const h=e[c-1],u=e[c];if(h===u)continue;const d=a(h),f=d&&Hv(s,Er(t,h,i),Er(t,u,i),r,o),p=d&&f?Wv(d,f,0,0,r,o):null;if(!d||!p)continue;const v=Ov(p,1);l.push({body:u,rank:c-1,step:1,strengthMilli:1e3,files:[],samples:v,span:zv(v,d,a(u))})}return l}class EL{constructor(t){this.canvas=t,this.renderer=new HR({canvas:t,antialias:!1,alpha:!1,depth:!0,stencil:!1,powerPreference:"default"}),this.renderer.setPixelRatio(1),this.renderer.outputColorSpace=Bo,this.renderer.info.autoReset=!1,this.renderer.debug.checkShaderErrors=!0,this.renderer.debug.onShaderError=(s,r,o,a)=>{const l=[s.getProgramInfoLog(r),s.getShaderInfoLog(o),s.getShaderInfoLog(a)].filter(Boolean).join(" ").trim();this.shaderErrors.push(l.slice(0,300)||"a shader program failed to link")},this.renderer.setClearColor(Jn(pt.world.space),1),this.target=this.makeTarget(this.width,this.height),this.blit=new nn({vertexShader:Hm,fragmentShader:l3,depthTest:!1,depthWrite:!1,uniforms:{uSource:{value:this.target.texture},uScale:{value:1}}});const e=new Xe(new Zo(2,2),this.blit);e.frustumCulled=!1,this.blitScene.add(e),this.overlayMat=new nn({vertexShader:Hm,fragmentShader:a3,depthTest:!1,depthWrite:!1,uniforms:{uOverlay:{value:null}}});const i=new Xe(e.geometry,this.overlayMat);i.frustumCulled=!1,this.overlayScene.add(i)}canvas;renderer;target;blitScene=new Ju;blitCamera=new iv(-1,1,1,-1,0,1);blit;width=Io(ei.default);height=ei.default;scale=1;shaderErrors=[];overlayScene=new Ju;overlayMat;overlayTex=null;makeTarget(t,e){return new ni(t,e,{minFilter:Ce,magFilter:Ce,generateMipmaps:!1,depthBuffer:!0,stencilBuffer:!1,samples:0})}resize(t,e,i,s){const r=S0(t),o=Io(r);(o!==this.width||r!==this.height)&&(this.target.dispose(),this.target=this.makeTarget(o,r),this.blit.uniforms.uSource.value=this.target.texture,this.width=o,this.height=r),this.scale=w0(o,r,e,i),this.blit.uniforms.uScale.value=this.scale,this.renderer.setSize(o*this.scale,r*this.scale,!1),this.canvas.style.width=`${o*this.scale/s}px`,this.canvas.style.height=`${r*this.scale/s}px`}render(t,e,i){e.aspect=this.width/this.height,e.updateProjectionMatrix();const s=this.renderer;s.info.reset(),s.setRenderTarget(this.target),s.render(t,e);const r=i?.(()=>this.readTarget())??null;return r&&this.drawOverlay(r),s.setRenderTarget(null),s.render(this.blitScene,this.blitCamera),{drawCalls:s.info.render.calls,triangles:s.info.render.triangles,width:this.width,height:this.height}}takeShaderErrors(){const t=this.shaderErrors;return this.shaderErrors=[],t}readTarget(){const{width:t,height:e}=this,i=new Uint8Array(t*e*4);this.renderer.readRenderTargetPixels(this.target,0,0,t,e,i);const s=new Uint8Array(t*e*4);for(let r=0;r<e;r++)s.set(i.subarray((e-1-r)*t*4,(e-r)*t*4),r*t*4);return s}drawOverlay(t){const{width:e,height:i}=this;(!this.overlayTex||this.overlayTex.image.width!==e||this.overlayTex.image.height!==i)&&(this.overlayTex?.dispose(),this.overlayTex=new tc(new Uint8Array(e*i*4),e,i,Un,Cn),this.overlayTex.minFilter=Ce,this.overlayTex.magFilter=Ce,this.overlayTex.generateMipmaps=!1,this.overlayMat.uniforms.uOverlay.value=this.overlayTex);const s=this.overlayTex.image.data;for(let o=0;o<i;o++)s.set(t.subarray(o*e*4,(o+1)*e*4),(i-1-o)*e*4);this.overlayTex.needsUpdate=!0;const r=this.renderer;r.autoClear=!1;try{r.render(this.overlayScene,this.blitCamera)}finally{r.autoClear=!0}}compileOverlay(){this.renderer.compile(this.overlayScene,this.blitCamera)}pixels(){const{width:t,height:e}=this,i=new Uint8Array(t*e*4);this.renderer.readRenderTargetPixels(this.target,0,0,t,e,i);const s=new Array(t*e*4);for(let r=0;r<e;r++){const o=(e-1-r)*t*4;for(let a=0;a<t*4;a++)s[r*t*4+a]=i[o+a]}return{width:t,height:e,rgba:s}}dispose(){this.target.dispose(),this.blit.dispose(),this.overlayMat.dispose(),this.overlayTex?.dispose(),this.renderer.dispose()}}const Di=16,Ar=6,Ls=4,Es=[-.6,-.62,-.6],As=[.6,.46,.6],sf=`
  out vec3 vPosW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,AL=`
  uniform mat4 uInvModel, uModel, uViewProj;
  uniform vec3 uLightLocal;
  uniform float uPixK;
  uniform vec3 uShell[4], uTrim[4], uAcc[4], uGlow[4], uScr[3], uSmoke[3];
  uniform vec3 uHeadB; uniform vec4 uHeadK; // half-size; corner, round, taper, flat
  uniform vec3 uRimC; uniform vec2 uRimR; uniform float uRimT;
  uniform vec4 uScreen; // half-width tan, half-height tan, centre height, superellipse exponent
  uniform float uBezel; uniform vec2 uEyePhys;
  uniform vec4 uEyeXf; // eye offset x, y (eye-box px), scale, blink
  uniform vec4 uGlyph; // glyph coverage 0..1, time into the work (s), flips per second, glyph pixel size
  uniform int uEyesOn, uGlyphSet;
  uniform vec3 uAntA, uAntB; uniform float uAntR, uAntTip;
  uniform vec3 uThrA, uThrB; uniform vec2 uThrR;
  uniform int uSkirtN; uniform vec3 uSkA[${Ls}], uSkB[${Ls}]; uniform float uSkR;
  uniform int uPuffN; uniform vec3 uPuffC[${Di}]; uniform float uPuffR[${Di}], uPuffA[${Di}];
  uniform int uSparkN; uniform vec3 uSparkC[${Ar}]; uniform float uSparkS[${Ar}];
  uniform int uEyes; uniform float uBlink;
  in vec3 vPosW;

  const vec3 BMIN = vec3(${Es.join(", ")});
  const vec3 BMAX = vec3(${As.join(", ")});
  const float K = 0.006; // crisp blend: add-ons read as separate parts through shading alone

  float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  float smax(float a, float b, float k) { return -smin(-a, -b, k); }
  float sdRoundBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
  float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
  float sdCapsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0)) - r; }
  // Tapered capsule from a (radius r1) to b (radius r2), Inigo Quilez's exact round cone.
  float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
    vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
    vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
    vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv); float y2 = y * y * l2; float z2 = z * z * l2;
    float k = sign(rr) * rr * rr * x2;
    if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
  }

  // The head: a rounded box blended toward an ellipsoid, tapered toward the bottom, its bottom
  // optionally cut flat (k = corner radius, round, taper, flat). Mirrored in JS (shapeField).
  float sdShape(vec3 q, vec3 b, vec4 k) {
    float t = clamp((q.y + b.y) / (2.0 * b.y), 0.0, 1.0);
    float s = 1.0 / mix(k.z, 1.0, t);
    vec3 r = vec3(q.x * s, q.y, q.z * s);
    float d = mix(sdRoundBox(r, b, k.x), sdEllipsoid(r, b), k.y) * min(1.0, 1.0 / s);
    if (k.w > 0.001) d = smax(d, -b.y * (1.0 - k.w) - q.y, 0.02);
    return d;
  }
  float dHead(vec3 p) { return sdShape(p, uHeadB, uHeadK); }
  // An elliptical ring hugging the head (scaled torus; under-stepped by the march).
  float dRim(vec3 p) { vec3 q = p - uRimC; float m = min(uRimR.x, uRimR.y); return length(vec2((length(q.xz / uRimR) - 1.0) * m, q.y)) - uRimT; }
  float dStalk(vec3 p) { return sdCapsule(p, uAntA, uAntB, uAntR); }
  float dTip(vec3 p) { return length(p - uAntB) - uAntTip; }
  float dLeg(vec3 p, int i) { return sdCapsule(p, uSkA[i], uSkB[i], uSkR); }
  float dThr(vec3 p) { return sdRoundCone(p, uThrA, uThrB, uThrR.x, uThrR.y); }

  float mapBody(vec3 p) {
    float d = dHead(p);
    d = smin(d, dRim(p), K);
    d = smin(d, dStalk(p), K);
    d = smin(d, dTip(p), K);
    d = smin(d, dThr(p), K);
    for (int i = 0; i < ${Ls}; i++) { if (i >= uSkirtN) break; d = smin(d, dLeg(p, i), K); }
    return d;
  }
  // Smoke: free-floating round puffs, each three blended spheres (a chunky cloud).
  float dPuff(vec3 p, int i) {
    vec3 c = uPuffC[i]; float r = uPuffR[i];
    float d = length(p - c) - r;
    d = smin(d, length(p - c - vec3(0.62, 0.3, 0.15) * r) - r * 0.72, r * 0.45);
    return smin(d, length(p - c - vec3(-0.58, 0.2, -0.25) * r) - r * 0.78, r * 0.45);
  }
  float mapSmoke(vec3 p, out float age) {
    float d = 1e9; age = 0.0;
    for (int i = 0; i < ${Di}; i++) {
      if (i >= uPuffN) break;
      if (uPuffR[i] <= 0.0) continue;
      if (length(p - uPuffC[i]) - uPuffR[i] * 2.2 > d) continue;
      float e = dPuff(p, i);
      if (e < d) { d = e; age = uPuffA[i]; }
    }
    return d;
  }
  float mapAll(vec3 p) { float a; return min(mapBody(p), mapSmoke(p, a)); }

  vec3 calcNormal(vec3 p, bool smoke) {
    const vec2 k = vec2(1.0, -1.0);
    const float e = 0.0015;
    if (smoke) {
      float a;
      return normalize(k.xyy * mapSmoke(p + k.xyy * e, a) + k.yyx * mapSmoke(p + k.yyx * e, a) + k.yxy * mapSmoke(p + k.yxy * e, a) + k.xxx * mapSmoke(p + k.xxx * e, a));
    }
    return normalize(k.xyy * mapBody(p + k.xyy * e) + k.yyx * mapBody(p + k.yyx * e) + k.yxy * mapBody(p + k.yxy * e) + k.xxx * mapBody(p + k.xxx * e));
  }
  // Self-shadowing and contact occlusion come from the body only (smoke stays bright and soft).
  float shadow(vec3 ro, vec3 rd) {
    float t = 0.02;
    for (int i = 0; i < 48; i++) {
      float h = mapBody(ro + rd * t);
      if (h < 0.002) return 0.0;
      t += max(h * 0.85, 0.008);
      if (t > 1.2) break;
    }
    return 1.0;
  }
  float occlusion(vec3 p, vec3 n) {
    float o = 0.0;
    for (int i = 1; i <= 4; i++) {
      float h = 0.018 * float(i);
      o += (h - mapBody(p + n * h)) / h;
    }
    return clamp(1.0 - o * 0.3, 0.0, 1.0);
  }

  // Face screen, in yaw/pitch about the head centre (normalised head space), so it wraps the head;
  // xy = screen coords (-1..1, y up), z = superellipse value (< 1 inside).
  vec3 screenQ(vec3 p) {
    vec3 n = p / uHeadB;
    vec2 q = vec2(atan(n.x, n.z) / atan(uScreen.x), (atan(n.y, length(n.xz)) - atan(uScreen.z)) / atan(uScreen.y));
    return vec3(q, pow(abs(q.x), uScreen.w) + pow(abs(q.y), uScreen.w));
  }
  // Screen coords -> the V2 32 x 24 eye box, fitted inside the screen at its real aspect.
  float eyeUnit() { return min(2.0 * uEyePhys.x / 32.0, 2.0 * uEyePhys.y / 24.0); }
  vec2 boxP(vec2 q) { return vec2(16.0, 12.0) + vec2(q.x * uEyePhys.x, -q.y * uEyePhys.y) / eyeUnit(); }

  // The V2 eye designs the two looks use (faces.js): 0 dots, 3 binocular. uBlink squashes them.
  float sdRRect(vec2 p, vec2 c, vec2 hs, float r) { vec2 q = abs(p - c) - hs + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float ring(vec2 p, vec2 c, float r) { float d = length(p - c); return max(d - r, r * 0.45 - d); } // disc minus pupil
  bool eyeLit(vec2 uv) {
    const float W = 32.0, CX = 16.0, CY = 12.0;
    const float e = 16.0 * 1.12;
    vec2 P = uv * vec2(32.0, 24.0);
    P.y = CY + (P.y - CY) / max(uBlink, 0.05);
    float d = 1e9;
    if (uEyes == 0) {
      for (int k = -1; k <= 1; k += 2) d = min(d, length(P - vec2(CX + float(k) * W * 0.22, CY)) - e * 0.2);
    } else {
      for (int k = -1; k <= 1; k += 2) d = min(d, ring(P, vec2(CX + float(k) * W * 0.21, CY), e * 0.27));
    }
    return d < 0.0;
  }
  bool eyesLit(vec2 P) {
    vec2 E = vec2(16.0, 12.0) + (P - vec2(16.0, 12.0) - vec2(uEyeXf.x, -uEyeXf.y)) / uEyeXf.z;
    return eyeLit(E / vec2(32.0, 24.0));
  }
  float hash1(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
  float hash2(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
  // Working face: the eyes go and the whole screen flashes with typed ASCII glyphs (a 5 x 7 pixel
  // font). Glyph pixels are squares in eye-box units, so only the pixel pass pixelates them.
  const int GLYPH_N = 17;
  const int SET_STAR[4] = int[4](14, 14, 3, 4); // Claude's asterisk spinner: * + .
  const int GLYPHS[119] = int[119](0, 14, 17, 21, 17, 14, 0, 0, 17, 10, 4, 10, 17, 0, 0, 31, 17, 17, 17, 31, 0, 0, 4, 4, 31, 4, 4, 0, 0, 0, 0, 4, 0, 0, 0, 1, 2, 2, 4, 8, 8, 16, 16, 8, 8, 4, 2, 2, 1, 6, 4, 4, 8, 4, 4, 6, 12, 4, 4, 2, 4, 4, 12, 0, 4, 0, 0, 4, 4, 8, 2, 4, 8, 16, 8, 4, 2, 8, 4, 2, 1, 2, 4, 8, 10, 10, 31, 10, 31, 10, 10, 0, 0, 31, 0, 31, 0, 0, 0, 4, 21, 14, 21, 4, 0, 14, 17, 19, 21, 25, 17, 14, 4, 12, 4, 4, 4, 4, 14);
  bool glyphLit(vec2 q, out int tone) {
    tone = 3;
    if (uGlyph.x <= 0.0) return false;
    float u = eyeUnit(), gp = uGlyph.w;
    vec2 S = uEyePhys / u;
    vec2 cell = vec2(6.0, 8.0) * gp;
    vec2 n = max(floor(2.0 * S / cell), vec2(1.0));
    vec2 P = vec2(q.x * S.x, -q.y * S.y) + n * cell * 0.5;
    vec2 ci = floor(P / cell);
    if (ci.x < 0.0 || ci.y < 0.0 || ci.x >= n.x || ci.y >= n.y) return false;
    vec2 cq = ((ci + 0.5) * cell - n * cell * 0.5) / S * 1.2;
    if (pow(abs(cq.x), uScreen.w) + pow(abs(cq.y), uScreen.w) > 1.0) return false;
    float id = ci.x + ci.y * 17.0;
    if (hash1(id + 3.1) >= uGlyph.x) return false;
    float flip = floor(uGlyph.y * uGlyph.z + hash1(id + 7.7) * 4.0);
    float h = hash2(vec2(id, flip));
    if (h > 0.86) return false;
    float hg = hash2(vec2(id + 0.5, flip + 0.25));
    int g = int(hg * float(GLYPH_N)) % GLYPH_N;
    if (uGlyphSet == 1) g = SET_STAR[int(hg * 4.0) % 4];
    ivec2 b = ivec2(floor((P - ci * cell) / gp - 0.5));
    if (b.x < 0 || b.x > 4 || b.y < 0 || b.y > 6) return false;
    tone = h < 0.22 ? 1 : h < 0.6 ? 2 : 3;
    return ((GLYPHS[g * 7 + b.y] >> (4 - b.x)) & 1) == 1;
  }
  bool glint(vec2 q) {
    float u = eyeUnit();
    float o = mix(6.0, 3.0, clamp((uScreen.w - 2.0) / 4.0, 0.0, 1.0));
    vec2 G = vec2((q.x + 1.0) * uEyePhys.x, (1.0 - q.y) * uEyePhys.y) / u - o;
    return (G.y >= 0.0 && G.y < 1.0 && G.x >= 0.0 && G.x < 2.0) || (G.y >= 1.0 && G.y < 2.0 && G.x >= 0.0 && G.x < 1.0);
  }

  // Colour region of a body point: 0 shell, 1 trim, 2 accent (legs), 3 screen, 4 glow.
  int region(vec3 p, out vec2 sq) {
    sq = vec2(0.0);
    float best = dHead(p), d;
    int part = 0; // 0 head 1 trim 2 accent 4 glow 7 nozzle
    d = dRim(p); if (d < best) { best = d; part = 1; }
    d = dStalk(p); if (d < best) { best = d; part = 1; }
    d = dTip(p); if (d < best) { best = d; part = 4; }
    d = dThr(p); if (d < best) { best = d; part = 7; }
    for (int i = 0; i < ${Ls}; i++) { if (i >= uSkirtN) break; d = dLeg(p, i); if (d < best) { best = d; part = 2; } }
    if (part == 0) {
      vec3 s = screenQ(p);
      sq = s.xy;
      if (s.z < 1.0) return 3;
      if (uBezel > 0.0 && s.z < pow(1.0 + uBezel, uScreen.w)) return 1;
      return 0;
    }
    if (part == 7) return dot(p - uThrB, normalize(uThrB - uThrA)) > 0.45 * uThrR.y ? 4 : 1; // the nozzle's mouth glows
    return part;
  }

  void main() {
    vec3 ro = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
    vec3 rd = normalize((uInvModel * vec4(vPosW, 1.0)).xyz - ro);
    vec3 t0 = (BMIN - ro) / rd, t1 = (BMAX - ro) / rd;
    vec3 tmin = min(t0, t1), tmax = max(t0, t1);
    float t = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
    float tf = min(min(tmax.x, tmax.y), tmax.z);
    bool hit = false;
    for (int i = 0; i < 180; i++) {
      float h = mapAll(ro + rd * t);
      if (h < 0.0010 * (1.0 + t)) { hit = true; break; }
      t += h * 0.85;
      if (t > tf) break;
    }
    vec3 c = vec3(0.0);
    bool have = false;
    float depth = gl_FragCoord.z;
    if (hit) {
      vec3 p = ro + rd * t;
      vec4 clip = uViewProj * (uModel * vec4(p, 1.0));
      depth = clip.z / clip.w * 0.5 + 0.5;
      float age;
      bool smoke = mapSmoke(p, age) < mapBody(p);
      vec3 n = calcNormal(p, smoke);
      vec3 L = normalize(uLightLocal);
      if (smoke) {
        float lit = dot(n, L);
        int b = lit > 0.35 ? 2 : lit > -0.3 ? 1 : 0;
        if (age > 0.62) b = max(b - 1, 0); // fading puffs step darker as they shrink
        c = uSmoke[b];
      } else {
        vec2 sq;
        int r = region(p, sq);
        if (r == 4) c = dot(n, -rd) > 0.6 ? uGlow[3] : uGlow[2];
        else {
          float lit = dot(n, L);
          if (shadow(p + n * 0.006, L) < 0.5) lit = min(lit, 0.1) - 0.3;
          lit -= (1.0 - occlusion(p, n)) * 0.6;
          int b = lit > 0.7 ? 3 : lit > 0.32 ? 2 : lit > -0.12 ? 1 : 0;
          if (r == 3) {
            vec3 refl = reflect(rd, n);
            c = (refl.y > 0.18 && b >= 2) ? uScr[1] : uScr[0];
            int tone;
            if (glyphLit(sq, tone)) c = uGlow[tone];
            else if (uEyesOn == 1 && eyesLit(boxP(sq))) c = uGlow[3];
            if (glint(sq)) c = uScr[2];
          } else if (r == 2) c = uAcc[b];
          else if (r == 1) c = uTrim[b];
          else c = uShell[b];
        }
      }
      have = true;
    }
    // Sparkles: crisp 1-pixel dots and + crosses at their projected pixel, hidden behind anything nearer.
    if (uSparkN > 0) {
      mat3 toLocal = mat3(uInvModel);
      vec3 R = normalize(toLocal * vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
      vec3 Up = normalize(toLocal * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
      vec3 F = cross(Up, R);
      for (int i = 0; i < ${Ar}; i++) {
        if (i >= uSparkN) break;
        if (uSparkS[i] < 0.5) continue;
        vec3 v = uSparkC[i] - ro;
        float along = dot(v, rd), dz = dot(v, F);
        if (along <= 0.0 || (hit && t < along)) continue;
        vec3 off = ro + rd * (dz / dot(rd, F)) - uSparkC[i];
        float pix = dz * uPixK;
        float dx = abs(dot(off, R)) / pix, dy = abs(dot(off, Up)) / pix;
        bool on = uSparkS[i] < 1.5 ? (dx < 0.5 && dy < 0.5) : ((dx < 0.5 && dy < 1.5) || (dy < 0.5 && dx < 1.5));
        if (on) {
          c = uSmoke[2]; have = true;
          vec4 sp = uViewProj * (uModel * vec4(ro + rd * (dz / dot(rd, F)), 1.0)); // the sparkle's own depth
          depth = sp.z / sp.w * 0.5 + 0.5;
        }
      }
    }
    if (!have) discard;
    gl_FragColor = vec4(c, 1.0);
    gl_FragDepth = depth;
  }
`,ac=12,Ji=1.5,TL=Math.PI*2,li=TL/ac,cr={bob:4,sway:2,drift:1},Vv={size:1.36,headW:.1275,headH:.095,headD:.125,headRound:.83,headCorner:.1,headTaper:.99,headFlat:.4,rimY:-.45,rimT:.019,antL:.045,antTilt:.15,screenW:1.17,screenH:.77,screenY:.18,screenRound:3,bezel:.18,eyes:3,eyeScale:1,gaze:0,glance:4.5,glyphRate:4,glyphPx:1.4,glyphSet:0,thrR:.0525,thrL:.015,thrFlare:.85,puffSize:.95,puffRate:.32,sparkles:3,bobAmp:.043,drift:.165,bank:.32,lookYaw:.5,skirtN:0,skirtL:.03,skirtR:.015,skirtSpread:.7,skirtZ:.1},CL={...Vv,eyes:0,glyphSet:1,sparkles:0,skirtN:4,skirtL:.05,skirtR:.019,skirtSpread:.7,skirtZ:.55},RL=n=>n==="claude-code"?"claude":"generic";function IL(n,t){const e=Fr(t),i={...n==="claude"?CL:Vv},s=Math.floor(e()*ac*Be)/Be,r=Math.floor(e()*3);i.puffRate+=(e()-.5)*.16,i.gaze+=(e()-.5)*2,i.glance+=(e()-.5)*2,i.lookYaw+=(e()-.5)*.12;const o=e();return n==="claude"&&(i.skirtL=.044+.012*o),{P:i,time:s,trim:r}}const Oe=(n=0,t=0,e=0)=>new W(n,t,e),Go=(n,t,e)=>n+(t-n)*e,kr=n=>Math.min(1,Math.max(0,n)),od=(n,t,e)=>{const i=kr((e-n)/(t-n));return i*i*(3-2*i)},LL=(n,t,e)=>{const i=kr(.5+.5*(t-n)/e);return Go(t,n,i)-e*i*(1-i)},PL=(n,t,e)=>-LL(-n,-t,e),DL=(n,t,e)=>{const i=Math.abs(n.x)-t.x+e,s=Math.abs(n.y)-t.y+e,r=Math.abs(n.z)-t.z+e;return Math.hypot(Math.max(i,0),Math.max(s,0),Math.max(r,0))+Math.min(Math.max(i,s,r),0)-e},NL=(n,t)=>{const e=Math.hypot(n.x/t.x,n.y/t.y,n.z/t.z),i=Math.hypot(n.x/(t.x*t.x),n.y/(t.y*t.y),n.z/(t.z*t.z));return e*(e-1)/i};function kL(n,t){return e=>{const i=kr((e.y+n.y)/(2*n.y)),s=1/Go(t[2],1,i),r=Oe(e.x*s,e.y,e.z*s);let o=Go(DL(r,n,t[0]),NL(r,n),t[1])*Math.min(1,1/s);return t[3]>.001&&(o=PL(o,-n.y*(1-t[3])-e.y,.02)),o}}function no(n,t,e,i=.8){let s=0,r=i;if(n(t)>0)return 0;for(let o=0;o<40;o++){const a=(s+r)/2;n(t.clone().addScaledVector(e,a))<0?s=a:r=a}return s}function FL(n){const t=Oe(n.headW,n.headH,n.headD),e=[n.headCorner*Math.min(n.headW,n.headH,n.headD),n.headRound,n.headTaper,n.headFlat],i=kL(t,e),s=Oe(),r=Oe(0,-1,0),o=n.rimY*n.headH,a=Oe(0,o,0),l={c:a,r:[no(i,a,Oe(1,0,0))+.35*n.rimT,no(i,a,Oe(0,0,1))+.35*n.rimT]},c=Oe(0,n.headH,-.12*n.headD).normalize(),h=c.clone().multiplyScalar(no(i,s,c)).multiplyScalar(.97),u=Oe(0,Math.cos(n.antTilt),-Math.sin(n.antTilt)).normalize(),d={a:h,b:h.clone().addScaledVector(u,n.antL)},f=Oe(0,-1,-.25).normalize(),p=Oe(0,-n.headH,-.08*n.headD).normalize(),v=p.clone().multiplyScalar(no(i,s,p,1)),m={a:v.clone().addScaledVector(f,-.5*n.thrL),b:v.clone().addScaledVector(f,n.thrL),axis:f},g=[];if(n.skirtN>0){const _=Math.max(1,Math.floor(n.skirtN/2)),E=[];for(let w=0;w<_;w++)E.push(_===1?1:.4+.6*w/(_-1));for(const w of[...E.map(T=>-T),...E].concat(n.skirtN%2?[0]:[]).slice(0,Ls)){const T=Oe(w*n.skirtSpread*n.headW,0,n.skirtZ*n.headD),M=T.clone().addScaledVector(r,no(i,T,r,1)-.4*n.skirtR);g.push({a:M,b:M.clone().addScaledVector(r,n.skirtL)})}}return{head:{b:t,k:e},rim:l,ant:d,thr:m,legs:g}}const Dn=(...n)=>{const t=Math.sin(n.reduce((e,i,s)=>e+i*[12.9898,78.233,37.719,4.581][s%4],0)+4.1414)*43758.5453;return t-Math.floor(t)},ad=(n,t)=>(n%t+t)%t;function Xv(n){const t=(o,a)=>{const l=o-a;return l>0&&l<.18?1-Math.sin(l/.18*Math.PI)*.88:1},e=ad(n,ac),i=(o,a)=>od(o,a,e),s=-i(1.6,2)+2*i(3,3.35)-i(4.4,4.8)+.6*i(10.9,11.2)-.6*i(11.6,11.95),r=i(5.6,6)*(1-i(10.2,10.6));return{glance:s,work:r,workT:Math.max(0,e-5.8),blink:Math.min(t(e,1),t(e,5.2),t(e,10.7))}}function OL(n){const e=kr((n-.35)/.65);return{glyphs:e,eyes:e<=0,eyeOpen:n>0?kr(1-n/.35):1}}const ld=new yi,UL=new hs,qv=new W;function yl(n,t){const e=n.drift*Math.sin(li*t*cr.drift),i=.45*n.drift*Math.sin(2*li*t*cr.drift),s=Math.cos(li*t),r=Math.cos(2*li*t),o=Math.sin(li*t),a=Math.sin(2*li*t),l=n.bobAmp*Math.sin(li*t*cr.bob),c=Math.sin(li*t*cr.sway),h=-n.bank*s+.05*c,u=.6*n.bank*r+.04*Math.sin(li*t*cr.sway+1.3),d=n.lookYaw*Xv(t).glance,f=new qt().compose(Oe(e,l,i),ld.setFromEuler(UL.set(u,d,h,"YXZ")),qv.set(n.size,n.size,n.size)),p=.55*Math.hypot(o,.6*a)+.3*Math.abs(s)*(n.bank/.3)+.5*Math.max(0,Math.cos(li*t*cr.bob));return{m:f,effort:p}}function BL(n,t,e){const i=ac/Ji,s=yl(t,e).m.clone().invert(),r=n.thr,o=[];for(let l=0;l<Di;l++){const c=(l+.7*Dn(0,l,1))/Di*Ji,h=Math.floor((e-c)/Ji),u=c+h*Ji,d=e-u,f=ad(h,i),p=Ji*(.5+.42*Dn(0,l,f,2)),v=yl(t,u),m=kr(t.puffRate*(.35+.75*v.effort));if(d>=p||Dn(0,l,f,3)>m)continue;const g=d/p,_=r.b.clone().applyMatrix4(v.m),E=r.axis.clone().transformDirection(v.m),w=.3*(.7+.6*Dn(0,l,f,4)),T=.22,M=w*T*(1-Math.exp(-d/T)),x=_.addScaledVector(E,M+.6*t.thrR).add(Oe((Dn(0,l,f,5)-.5)*.08*d,.05*d*d-.01*d,(Dn(0,l,f,6)-.5)*.08*d)),y=od(0,.12,g)*(1-od(.6,1,g)),R=.028*t.puffSize*(.75+.5*Dn(0,l,f,7))*(.7+.7*g)*y;o.push({c:x.applyMatrix4(s),r:R,u:g})}const a=[];for(let l=0;l<Math.min(t.sparkles,Ar);l++){const c=(l+.6*Dn(l,11))/Math.max(1,t.sparkles)*Ji,h=Math.floor((e-c)/Ji),u=c+h*Ji,d=ad(h,i),f=e-u,p=.75;if(f>=p||Dn(l,d,12)>.85){a.push({c:Oe(),s:0});continue}const v=yl(t,u).m,m=r.axis.clone().transformDirection(v),g=Oe(Dn(l,d,14)-.5,.3+.4*Dn(l,d,15),Dn(l,d,16)-.5).multiplyScalar(.16),_=r.b.clone().applyMatrix4(v).addScaledVector(m,.03+.12*Math.sqrt(f)).addScaledVector(g,f),E=f/p;a.push({c:_.applyMatrix4(s),s:E<.2||E>.7?1:2})}return{puffs:o,sparks:a}}const zL=new zi(As[0]-Es[0],As[1]-Es[1],As[2]-Es[2]).translate((As[0]+Es[0])/2,(As[1]+Es[1])/2,(As[2]+Es[2])/2),bg=n=>Array.from({length:n},()=>Oe()),Sg=(n,t,e)=>Array.from({length:t},(i,s)=>n[s]??e());function WL(n,t){const e=pt.drone[n],i=n==="claude"?[e.trim,e.trimB,e.trimC]:[e.trim];return{shell:ee(e.shell,4),trim:ee(i[t%i.length],4),acc:ee(e.accent,4),glow:ee(pt.accent.teal,4),scr:ee([...pt.crew.visor,pt.crew.glint],3),smoke:ee(e.smoke,3)}}class $L{constructor(t,e){this.look=t;const{P:i,time:s,trim:r}=IL(t,e);this.P=i,this.time=s;const o=this.lay=FL(i),a=WL(t,r),l={uInvModel:{value:new qt},uModel:{value:new qt},uViewProj:{value:new qt},uLightLocal:{value:Oe()},uPixK:{value:.0035},uShell:{value:a.shell},uTrim:{value:a.trim},uAcc:{value:a.acc},uGlow:{value:a.glow},uScr:{value:a.scr},uSmoke:{value:a.smoke},uHeadB:{value:o.head.b},uHeadK:{value:new be(...o.head.k)},uRimC:{value:o.rim.c},uRimR:{value:new $t(...o.rim.r)},uRimT:{value:i.rimT},uScreen:{value:new be(i.screenW,i.screenH,i.screenY,i.screenRound)},uBezel:{value:i.bezel},uEyePhys:{value:new $t(Math.min(i.headW*Go(i.screenW,Math.sin(Math.atan(i.screenW)),i.headRound),i.headW*.95),i.headH*Go(i.screenH,Math.sin(Math.atan(i.screenH)),i.headRound))},uEyeXf:{value:new be(0,0,i.eyeScale,1)},uGlyph:{value:new be},uEyesOn:{value:1},uGlyphSet:{value:i.glyphSet},uEyes:{value:i.eyes},uBlink:{value:1},uAntA:{value:o.ant.a},uAntB:{value:o.ant.b},uAntR:{value:.0105},uAntTip:{value:.018},uThrA:{value:o.thr.a},uThrB:{value:o.thr.b},uThrR:{value:new $t(i.thrR,i.thrR*i.thrFlare)},uSkirtN:{value:o.legs.length},uSkA:{value:Sg(o.legs.map(c=>c.a),Ls,Oe)},uSkB:{value:Sg(o.legs.map(c=>c.b),Ls,Oe)},uSkR:{value:i.skirtR},uPuffN:{value:0},uPuffC:{value:bg(Di)},uPuffR:{value:new Array(Di).fill(0)},uPuffA:{value:new Array(Di).fill(0)},uSparkN:{value:0},uSparkC:{value:bg(Ar)},uSparkS:{value:new Array(Ar).fill(0)}};this.U=l,this.material=new nn({vertexShader:sf,fragmentShader:AL,uniforms:l,side:Ve}),this.proxy=new Xe(zL,this.material),this.proxy.onBeforeRender=(c,h,u)=>{l.uViewProj.value.multiplyMatrices(u.projectionMatrix,u.matrixWorldInverse)},this.body.add(this.proxy),this.root.add(this.body)}look;root=new $e;body=new $e;proxy;P;lay;time;U;material;update(t,e){const{P:i,U:s}=this,r=t+this.time;yl(i,r).m.decompose(this.body.position,this.body.quaternion,this.body.scale);const a=Xv(r),l=OL(a.work),c=Math.min(a.blink,l.eyeOpen);s.uBlink.value=c,s.uEyesOn.value=l.eyes?1:0,s.uEyeXf.value.set(i.glance*a.glance,i.gaze,i.eyeScale,c),s.uGlyph.value.set(l.glyphs,a.workT,i.glyphRate,i.glyphPx);const{puffs:h,sparks:u}=BL(this.lay,i,r);s.uPuffN.value=h.length,h.forEach((f,p)=>{s.uPuffC.value[p].copy(f.c),s.uPuffR.value[p]=f.r,s.uPuffA.value[p]=f.u}),s.uSparkN.value=u.length,u.forEach((f,p)=>{s.uSparkC.value[p].copy(f.c),s.uSparkS.value[p]=f.s}),s.uPixK.value=e,this.root.updateMatrixWorld(!0);const d=this.proxy.matrixWorld;s.uModel.value.copy(d),s.uInvModel.value.copy(d).invert(),d.decompose(GL,ld,qv),s.uLightLocal.value.copy(ii.uLight.value).applyQuaternion(ld.invert())}dispose(){this.material.dispose()}}const GL=new W;class Yv{group=new $e;items=[];set(t){for(const e of this.items)this.group.remove(e.drone.root),e.drone.dispose();this.items=t.map(e=>({entry:e,drone:new $L(RL(e.tool),e.seed)}));for(const e of this.items)this.group.add(e.drone.root)}get entries(){return this.items.map(t=>t.entry)}spheres(t,e){return this.items.map(({entry:i})=>{const s=su(t,i.home,i.seed,e);return s?{centre:s.centre,radius:Al}:null})}pose(t,e,i,s,r=[0,0,0]){const o=Bn(e)*Ui,a=2*Math.tan(i*Math.PI/360)/s;for(const{entry:l,drone:c}of this.items){const h=su(t,l.home,l.seed,e);c.root.visible=h!==null,h&&(c.root.position.set(h.centre[0]-r[0],h.centre[1]-r[1],h.centre[2]-r[2]),c.root.rotation.set(0,h.yaw,0),c.root.scale.setScalar(J0),c.update(Math.round(o*Be)/Be,a))}}dispose(){this.set([])}}const HL=["dots","cyclops","visor","binocular","three","happy","led","heartbeat","slant","x"];function VL(n,t,e){const i=Fr((n^739982445)>>>0);return{eyes:Math.floor(i()*HL.length),colour:Math.floor(i()*t),phaseFrames:Math.floor(i()*e)}}const XL=`
  uniform int uEyes;
  uniform float uBlink;
  float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
  float sdRRect(vec2 p, vec2 c, vec2 hs, float r) { vec2 q = abs(p - c) - hs + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float ring(vec2 p, vec2 c, float r) { float d = length(p - c); return max(d - r, r * 0.45 - d); } // disc minus pupil
  float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
  bool inQuad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) { // convex, either winding
    float s0 = cross2(b - a, p - a), s1 = cross2(c - b, p - b), s2 = cross2(d - c, p - c), s3 = cross2(a - d, p - d);
    return (s0 >= 0.0 && s1 >= 0.0 && s2 >= 0.0 && s3 >= 0.0) || (s0 <= 0.0 && s1 <= 0.0 && s2 <= 0.0 && s3 <= 0.0);
  }

  bool eyeLit(vec2 uv) {
    const float W = 32.0, CX = 16.0, CY = 12.0;
    const float e = 16.0 * 1.12; // min(24, 32 * 0.5) * 1.12
    vec2 P = uv * vec2(32.0, 24.0);
    P.y = CY + (P.y - CY) / max(uBlink, 0.05);
    float d = 1e9;
    if (uEyes == 0) { // dots
      for (int k = -1; k <= 1; k += 2) d = min(d, length(P - vec2(CX + float(k) * W * 0.22, CY)) - e * 0.2);
    } else if (uEyes == 1) { // cyclops
      d = ring(P, vec2(CX, CY), e * 0.36);
    } else if (uEyes == 2) { // visor slit (pill)
      float h = e * 0.24;
      d = sdRRect(P, vec2(CX, CY), vec2(W * 0.34, h * 0.5), h * 0.5);
    } else if (uEyes == 3) { // binocular
      for (int k = -1; k <= 1; k += 2) d = min(d, ring(P, vec2(CX + float(k) * W * 0.21, CY), e * 0.27));
    } else if (uEyes == 4) { // three
      for (int k = -1; k <= 1; k++) d = min(d, length(P - vec2(CX + float(k) * W * 0.26, CY)) - e * 0.15);
    } else if (uEyes == 5) { // happy ^ ^
      float dy = e * 0.13, hw = W * 0.1;
      for (int k = -1; k <= 1; k += 2) {
        float cx = CX + float(k) * W * 0.22;
        d = min(d, min(sdSeg(P, vec2(cx - hw, CY + dy), vec2(cx, CY - dy)), sdSeg(P, vec2(cx, CY - dy), vec2(cx + hw, CY + dy))) - e * 0.055);
      }
    } else if (uEyes == 6) { // LED bar: 4 cells with 8% gaps
      float h = e * 0.22, w = W * 0.7, gap = w * 0.08, cw = (w - gap * 3.0) / 4.0;
      for (int i = 0; i < 4; i++) d = min(d, sdRRect(P, vec2(CX - w * 0.5 + float(i) * (cw + gap) + cw * 0.5, CY), vec2(cw * 0.5, h * 0.5), 0.8));
    } else if (uEyes == 7) { // heartbeat ECG
      float w = W * 0.36, a = e * 0.24;
      vec2 q0 = vec2(CX - w, CY), q1 = vec2(CX - w * 0.3, CY), q2 = vec2(CX - w * 0.1, CY - a);
      vec2 q3 = vec2(CX + w * 0.15, CY + a), q4 = vec2(CX + w * 0.35, CY), q5 = vec2(CX + w, CY);
      d = min(min(min(sdSeg(P, q0, q1), sdSeg(P, q1, q2)), min(sdSeg(P, q2, q3), sdSeg(P, q3, q4))), sdSeg(P, q4, q5)) - 1.1;
    } else if (uEyes == 8) { // slant: angled trapezoids
      float t = max(e * 0.17, 2.4);
      for (int k = -1; k <= 1; k += 2) {
        float o = CX + float(k) * W * 0.36, i = CX + float(k) * W * 0.07;
        if (inQuad(P, vec2(o, CY - t), vec2(i, CY - t * 0.1), vec2(i, CY + t), vec2(o, CY + t))) return true;
      }
    } else { // X eyes
      float a = max(e * 0.15, 2.6), sw = max(e * 0.1, 2.2);
      for (int k = -1; k <= 1; k += 2) {
        float cx = CX + float(k) * W * 0.22;
        d = min(d, min(sdSeg(P, vec2(cx - a, CY - a), vec2(cx + a, CY + a)), sdSeg(P, vec2(cx - a, CY + a), vec2(cx + a, CY - a))) - sw * 0.5);
      }
    }
    return d < 0.0;
  }

  // Monitor-reflection glint: a small fixed L in the screen's top-left corner, clear of every design.
  bool glintLit(vec2 uv) {
    vec2 G = uv * vec2(32.0, 24.0);
    return (G.y >= 3.0 && G.y < 4.0 && G.x >= 4.0 && G.x < 6.0) || (G.y >= 4.0 && G.y < 5.0 && G.x >= 4.0 && G.x < 5.0);
  }
`,qL=.95,YL=.03,Ie={headFrac:.57,helmetSink:.05,legShare:.535,torsoW:.16,torsoD:.121,torsoCorner:.65,armLen:.19,armR:.058,armTaper:.93,armSplay:.785,elbowBend:.6,legR:.07,legTaper:.92,hipX:.09,kneeBend:1.15,mittR:.063,bootW:.065,bootH:.045,bootL:.09,bodyBlend:.042,bendBlend:.037,neckBlend:.042,partBlend:.006,ringT:.018,cuffScale:1.2,packW:.184,packH:.137,packD:.079,packRound:.53},gn=(n=0,t=0,e=0)=>new W(n,t,e),KL=(n,t,e)=>{const i=Math.abs(n.x)-t.x+e,s=Math.abs(n.y)-t.y+e,r=Math.abs(n.z)-t.z+e;return Math.hypot(Math.max(i,0),Math.max(s,0),Math.max(r,0))+Math.min(Math.max(i,s,r),0)-e};function _l(n,t,e,i=.6){let s=0,r=i;if(n(t)>0)return 0;for(let o=0;o<40;o++){const a=(s+r)/2;n(t.clone().addScaledVector(e,a))<0?s=a:r=a}return s}const Xa=(n,t,e)=>gn(n*Math.sin(t)*Math.cos(e),-Math.cos(t)*Math.cos(e),Math.sin(e));function ZL(n=Ie){const t=n.headFrac/2,e={c:gn(0,1-t,0),r:t},i=1-2*t+n.helmetSink,s=n.legShare*i,r=(i-s)/2,o={c:gn(0,(i+s)/2,0),b:gn(n.torsoW,r,n.torsoD),corner:n.torsoCorner*Math.min(n.torsoW,r,n.torsoD)},a=T=>KL(T.clone().sub(o.c),o.b,o.corner),l=i-.7*n.armR,c=_l(a,gn(0,l,0),gn(1,0,0))+.4*n.armR,h=Math.min(n.hipX,Math.max(.02,n.torsoW-.35*n.legR)),u=gn(h,s-.1*n.legR,0),d=1.75*n.bootH,f=o.c.y+.1*r,p=_l(a,gn(0,f,0),gn(0,0,-1)),v={c:gn(0,f,-(p+.75*n.packD)),b:gn(n.packW,n.packH,n.packD),r:n.packRound*Math.min(n.packW,n.packH,n.packD)},g=[_l(a,gn(0,o.c.y,0),gn(0,0,1))-.3*Math.min(n.torsoD,.1),Math.min(.39*n.torsoW,.06),o.c.y,Math.min(.32*r,.034)],_=i-.4*n.helmetSink+n.ringT,E=(_-e.c.y)/e.r,w={c:gn(0,_,0),r:e.r*Math.sqrt(Math.max(.02,1-E*E))+.2*n.ringT};return{P:n,head:e,torso:o,shoulder:gn(c,l,0),hip:u,ankleY:d,pack:v,panel:g,collar:w,field:a}}function JL(n,t,e,i,s){const{P:r}=n,o=Math.PI*2/e,a=Math.sin(t*2*o),l=[r.armR,r.armR*r.armTaper,r.legR,r.legR*r.legTaper];for(const[c,h]of[[0,-1],[3,1]]){const u=Math.sin(t*2*o+.6+h*.4),d=n.shoulder.clone().setX(h*n.shoulder.x),f=Xa(h,r.armSplay+.03*a,.3),p=Xa(h,r.armSplay*.27+.04*a,r.elbowBend*(1+.14*u)),v=d.clone().addScaledVector(f,r.armLen*.51);i[c].copy(d),i[c+1].copy(v),i[c+2].copy(v).addScaledVector(p,r.armLen*.49);const m=c/3;s[m]={c:d.clone().addScaledVector(f,.3*r.armR),a:f,r:r.armR+.25*r.ringT},s[4+m]={c:i[c+2].clone().addScaledVector(p,-.15*r.ringT),a:p,r:l[1]*r.cuffScale}}for(const[c,h,u]of[[6,-1,1],[9,1,.82]]){const d=r.kneeBend*u*(1+.12*Math.sin(t*2*o+h)),f=n.hip.clone().setX(h*n.hip.x),p=.45*d,v=.55*d,m=(f.y-n.ankleY)/(Math.cos(p)+Math.cos(v)),g=Xa(h,.06,p),_=Xa(h,.02,-v);i[c].copy(f),i[c+1].copy(f).addScaledVector(g,m),i[c+2].copy(i[c+1]).addScaledVector(_,m);const E=(c-6)/3,w=_l(n.field,f,g,.3);s[2+E]={c:f.clone().addScaledVector(g,w+.2*r.ringT),a:g,r:r.legR+.25*r.ringT},s[6+E]={c:i[c+2].clone().addScaledVector(_,-1.1*r.ringT-.2*r.bootH),a:_,r:l[3]*r.cuffScale}}}const Ts=[-.64,-.06,-.52],Cs=[.64,1.06,.52],Nn=ZL(),Le=n=>{const t=String(n);return/[.e]/.test(t)?t:`${t}.0`},hr=n=>`vec3(${Le(n.x)}, ${Le(n.y)}, ${Le(n.z)})`,jL=`
  uniform vec3 uJ[12];
  uniform vec3 uRingC[8];
  uniform vec3 uRingA[8];
  uniform float uRingR[8];

  const vec3 BMIN = vec3(${Ts.map(Le).join(", ")});
  const vec3 BMAX = vec3(${Cs.map(Le).join(", ")});
  const vec3 HEAD = ${hr(Nn.head.c)};
  const float HEAD_R = ${Le(Nn.head.r)};
  const vec3 TORSO_C = ${hr(Nn.torso.c)};
  const vec3 TORSO_B = ${hr(Nn.torso.b)};
  const float TORSO_R = ${Le(Nn.torso.corner)};
  const vec3 PACK_C = ${hr(Nn.pack.c)};
  const vec3 PACK_B = ${hr(Nn.pack.b)};
  const float PACK_R = ${Le(Nn.pack.r)};
  const vec3 COLLAR_C = ${hr(Nn.collar.c)};
  const float COLLAR_R = ${Le(Nn.collar.r)};
  const vec4 PANEL = vec4(${Nn.panel.map(Le).join(", ")}); // chest panel: front z, half-width, centre y, half-height
  const vec4 LIMB_R = vec4(${[Ie.armR,Ie.armR*Ie.armTaper,Ie.legR,Ie.legR*Ie.legTaper].map(Le).join(", ")}); // arm at shoulder, wrist; leg at hip, ankle
  const float MITT_R = ${Le(Ie.mittR)};
  const vec3 BOOT_B = vec3(${[Ie.bootW,Ie.bootH,Ie.bootL].map(Le).join(", ")});
  const float BOOT_R = ${Le(.8*Math.min(Ie.bootW,Ie.bootH,Ie.bootL))};
  const vec3 BOOT_OFF = vec3(0.0, ${Le(-.75*Ie.bootH)}, ${Le(.31*Ie.bootL)});
  const float RING_T = ${Le(Ie.ringT)};
  const float K_NECK = ${Le(Ie.neckBlend)}, K_BODY = ${Le(Ie.bodyBlend)}, K_BEND = ${Le(Ie.bendBlend)}, K_PART = ${Le(Ie.partBlend)};

  float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
  float sdRoundBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
  // Tapered capsule from a (radius r1) to b (radius r2), Inigo Quilez's exact round cone.
  float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
    vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
    vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
    vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv); float y2 = y * y * l2; float z2 = z * z * l2;
    float k = sign(rr) * rr * rr * x2;
    if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
  }
  float sdTorus(vec3 p, vec3 c, vec3 ax, float R, float r) { vec3 q = p - c; float a = dot(q, ax); return length(vec2(length(q - ax * a) - R, a)) - r; }

  float dHelmet(vec3 p) { return length(p - HEAD) - HEAD_R; }
  float dTorso(vec3 p) { return sdRoundBox(p - TORSO_C, TORSO_B, TORSO_R); }
  float dPack(vec3 p) { return sdRoundBox(p - PACK_C, PACK_B, PACK_R); }
  float dCollar(vec3 p) { return sdTorus(p, COLLAR_C, vec3(0.0, 1.0, 0.0), COLLAR_R, RING_T * 1.25); }
  // Limb i (0 left arm, 3 right arm, 6 left leg, 9 right leg): the upper and lower segments.
  float dUpper(vec3 p, int i, float r0, float r1) { return sdRoundCone(p, uJ[i], uJ[i + 1], r0, mix(r0, r1, 0.5)); }
  float dLower(vec3 p, int i, float r0, float r1) { return sdRoundCone(p, uJ[i + 1], uJ[i + 2], mix(r0, r1, 0.5), r1); }
  float dRing(vec3 p, int k, float t) { return sdTorus(p, uRingC[k], uRingA[k], uRingR[k], t); }
  float dMitt(vec3 p, int i) { return length(p - (uJ[i + 2] + normalize(uJ[i + 2] - uJ[i + 1]) * MITT_R * 0.5)) - MITT_R; }
  float dBoot(vec3 p, int i) { return sdRoundBox(p - (uJ[i + 2] + BOOT_OFF), BOOT_B, BOOT_R); }
  // One smooth bent tube: the two segments smooth-unioned at the elbow or knee.
  float limb(vec3 p, int i, float r0, float r1) { return smin(dUpper(p, i, r0, r1), dLower(p, i, r0, r1), K_BEND); }

  // The core (helmet, torso, neck seal, pack), then each limb blended into the core alone, so
  // limbs never melt into each other (a mitt resting on a thigh stays a mitt). The grey parts
  // (rings, cuffs, collar) join with a small crisp blend so they read as separate pieces.
  float map(vec3 p) {
    float core = smin(dHelmet(p), dTorso(p), K_NECK);
    core = smin(core, dCollar(p), K_PART);
    core = smin(core, dPack(p), 0.015);
    float d = core;
    for (int s = 0; s < 2; s++) {
      int a = s * 3, l = 6 + s * 3;
      float arm = smin(core, limb(p, a, LIMB_R.x, LIMB_R.y), K_BODY);
      arm = smin(arm, dRing(p, s, RING_T * 1.1), K_PART);
      arm = smin(arm, dMitt(p, a), 0.02);
      arm = smin(arm, dRing(p, 4 + s, RING_T), K_PART);
      float leg = smin(core, limb(p, l, LIMB_R.z, LIMB_R.w), K_BODY);
      leg = smin(leg, dRing(p, 2 + s, RING_T * 1.1), K_PART);
      leg = smin(leg, dBoot(p, l), 0.02);
      leg = smin(leg, dRing(p, 6 + s, RING_T), K_PART);
      d = min(d, min(arm, leg));
    }
    return d;
  }

  // Visor screen: a rounded rectangle in yaw/pitch about the helmet centre, ~4:3 once
  // projected onto the sphere. xy = screen uv (0..1, y down), z = superellipse value.
  vec3 visorUV(vec3 p) {
    vec3 d = normalize(p - HEAD);
    float yaw = atan(d.x, d.z);
    float pitch = asin(clamp(d.y, -1.0, 1.0)) + 0.02;
    vec2 q = vec2(yaw / 0.74, pitch / 0.54);
    return vec3(q.x * 0.5 + 0.5, 0.5 - q.y * 0.5, pow(abs(q.x), 5.0) + pow(abs(q.y), 5.0));
  }

  // Colour region of the nearest part: 0 suit, 1 gear, 2 contributor accent, 3 visor.
  // The contributor colour sits on the shoulder rings (no sleeve band) and the pack stripe.
  int region(vec3 p) {
    float best = dHelmet(p);
    int part = 0; // 0 helmet 1 torso 2 pack 3 white limb 4 gear 5 shoulder ring
    float d;
    d = dTorso(p); if (d < best) { best = d; part = 1; }
    d = dPack(p); if (d < best) { best = d; part = 2; }
    d = dCollar(p); if (d < best) { best = d; part = 4; }
    for (int s = 0; s < 2; s++) {
      int a = s * 3, l = 6 + s * 3;
      d = dUpper(p, a, LIMB_R.x, LIMB_R.y); if (d < best) { best = d; part = 3; }
      d = dLower(p, a, LIMB_R.x, LIMB_R.y); if (d < best) { best = d; part = 3; }
      d = dRing(p, s, RING_T * 1.1); if (d < best) { best = d; part = 5; }
      d = dMitt(p, a); if (d < best) { best = d; part = 4; }
      d = dRing(p, 4 + s, RING_T); if (d < best) { best = d; part = 4; }
      d = dUpper(p, l, LIMB_R.z, LIMB_R.w); if (d < best) { best = d; part = 3; }
      d = dLower(p, l, LIMB_R.z, LIMB_R.w); if (d < best) { best = d; part = 3; }
      d = dRing(p, 2 + s, RING_T * 1.1); if (d < best) { best = d; part = 4; }
      d = dBoot(p, l); if (d < best) { best = d; part = 4; }
      d = dRing(p, 6 + s, RING_T); if (d < best) { best = d; part = 4; }
    }
    if (part == 0) {
      float e = visorUV(p).z;
      return e < 1.0 ? 3 : e < 1.75 ? 1 : 0; // screen, then a gear-tone bezel
    }
    if (part == 1) return (p.z > PANEL.x && abs(p.x) < PANEL.y && abs(p.y - PANEL.z) < PANEL.w) ? 1 : 0; // chest panel
    if (part == 2) return abs(p.y - (PACK_C.y + PACK_B.y * 0.38)) < PACK_B.y * 0.25 ? 2 : 1; // pack + contributor stripe
    if (part == 5) return 2;
    return part == 4 ? 1 : 0;
  }
`,QL=`
  uniform mat4 uInvModel;
  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform vec3 uLightLocal;
  uniform vec3 uSuit[4];
  uniform vec3 uGear[4];
  uniform vec3 uAccent[4];
  uniform vec3 uVisor[2];
  uniform vec3 uGlint;
  uniform vec3 uEyeGlow; // the eye light: the contributor ramp's step 2
  ${_i}
  ${XL}
  ${jL}
  in vec3 vPosW;

  vec3 calcNormal(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float e = 0.0015;
    return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
  }
  float shadow(vec3 ro, vec3 rd) {
    float t = 0.02;
    for (int i = 0; i < 48; i++) {
      float h = map(ro + rd * t);
      if (h < 0.002) return 0.0;
      t += max(h * 0.85, 0.008);
      if (t > 1.4) break;
    }
    return 1.0;
  }
  float occlusion(vec3 p, vec3 n) {
    float o = 0.0;
    for (int i = 1; i <= 4; i++) {
      float h = 0.025 * float(i);
      o += (h - map(p + n * h)) / h;
    }
    return clamp(1.0 - o * 0.3, 0.0, 1.0);
  }

  void main() {
    vec3 ro = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
    vec3 rd = normalize((uInvModel * vec4(vPosW, 1.0)).xyz - ro);
    vec3 t0 = (BMIN - ro) / rd, t1 = (BMAX - ro) / rd;
    vec3 tmin = min(t0, t1), tmax = max(t0, t1);
    float t = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
    float tf = min(min(tmax.x, tmax.y), tmax.z);
    bool hit = false;
    for (int i = 0; i < 160; i++) {
      float h = map(ro + rd * t);
      if (h < 0.0012 * (1.0 + t)) { hit = true; break; }
      t += h * 0.8; // under-step a little to stay on the thin rings
      if (t > tf) break;
    }
    if (!hit) discard;
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 L = normalize(uLightLocal);
    float lit = dot(n, L);
    if (shadow(p + n * 0.006, L) < 0.5) lit = min(lit, 0.1) - 0.3;
    lit -= (1.0 - occlusion(p, n)) * 0.6;
    int b = lit > 0.7 ? 3 : lit > 0.32 ? 2 : lit > -0.12 ? 1 : 0;
    int r = region(p);
    vec3 c;
    if (r == 3) {
      vec3 refl = reflect(rd, n);
      c = (refl.y > 0.18 && b >= 2) ? uVisor[1] : uVisor[0];
      // Eyes: evaluated analytically at the hit point, glowing unlit in the contributor colour; the
      // internal-resolution render is what pixelates them.
      vec2 uv = visorUV(p).xy;
      if (eyeLit(uv)) c = uEyeGlow;
      if (glintLit(uv)) c = uGlint;
    } else if (r == 2) c = uAccent[b];
    else if (r == 1) c = uGear[b];
    else c = uSuit[b];
    vec4 pw = uModel * vec4(p, 1.0);
    gl_FragColor = vec4(depthFade(c, pw.xyz, 1.0), 1.0);
    vec4 clip = uViewProj * pw;
    gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  }
`,tP=new zi(Cs[0]-Ts[0],Cs[1]-Ts[1],Cs[2]-Ts[2]).translate((Cs[0]+Ts[0])/2,(Cs[1]+Ts[1])/2,(Cs[2]+Ts[2])/2),wg=Object.keys(pt.crew.contributors);function eP(n){const t=VL(n,wg.length,bn*Be);return{eyes:t.eyes,colour:wg[t.colour],phase:t.phaseFrames/Be}}function nP(n,t){const e=((n+t*.37)%bn+bn)%bn;return e>.18?1:1-Math.sin(e/.18*Math.PI)*.88}function iP(n){const t=Math.PI*2/bn;return{bob:Math.sin(n*2*t)*.05,roll:Math.sin(n*t)*.07,pitch:Math.sin(n*t+1.3)*.05}}const Mg=new yi,sP=new W,rP=new W;class oP{constructor(t){this.look=t,this.lift.position.y=YL,this.body.scale.setScalar(qL),this.root.add(this.lift),this.lift.add(this.body);const e=pt.crew,i=e.contributors[t.colour],s={uInvModel:{value:new qt},uModel:{value:new qt},uViewProj:{value:new qt},uLightLocal:{value:new W},uSuit:{value:ee(e.suit,4)},uGear:{value:ee(e.gear,4)},uAccent:{value:ee(i,4)},uVisor:{value:ee(e.visor,2)},uGlint:{value:ee([e.glint],1)[0]},uEyeGlow:{value:ee([i[2]],1)[0]},uEyes:{value:t.eyes},uBlink:{value:1},uJ:{value:this.joints},uRingC:{value:Array.from({length:8},()=>new W)},uRingA:{value:Array.from({length:8},()=>new W(0,1,0))},uRingR:{value:new Array(8).fill(.05)}};this.material=Ns(QL,s,{vertexShader:sf,side:Ve}),this.proxy=new Xe(tP,this.material),this.proxy.onBeforeRender=(r,o,a)=>{this.material.uniforms.uViewProj.value.multiplyMatrices(a.projectionMatrix,a.matrixWorldInverse)},this.body.add(this.proxy)}look;root=new $e;lift=new $e;body=new $e;proxy;material;joints=Array.from({length:12},()=>new W);rings=[];update(t){const e=t+this.look.phase,i=this.material.uniforms;JL(Nn,e,bn,this.joints,this.rings),this.rings.forEach((o,a)=>{i.uRingC.value[a].copy(o.c),i.uRingA.value[a].copy(o.a).normalize(),i.uRingR.value[a]=o.r});const s=iP(e);this.body.position.y=s.bob,this.body.rotation.set(s.pitch,0,s.roll),i.uBlink.value=nP(e,this.look.phase),this.root.updateMatrixWorld(!0);const r=this.proxy.matrixWorld;i.uModel.value.copy(r),i.uInvModel.value.copy(r).invert(),r.decompose(sP,Mg,rP),i.uLightLocal.value.copy(ii.uLight.value).applyQuaternion(Mg.invert())}dispose(){this.material.dispose()}}const aP=n=>`
  uniform mat4 uInvModel;
  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform vec3 uLightLocal;
  uniform vec3 uShell[4];
  uniform vec3 uTrim[4];
  uniform vec3 uMetal[4];
  uniform vec3 uGold[4];
  uniform vec3 uInterior; // a window's inside: a lighter indigo than the visors, so they read in it
  uniform vec3 uFlame[4];
  uniform vec3 uLights[2];
  uniform int uFlameOn;
  in vec3 vPosW;
  ${_i}
  ${Rw(n)}

  float scene(vec3 p) {
    int j;
    float d = hull(p);
    if (uFlameOn == 1) d = min(d, flameField(p, j));
    return d;
  }
  vec3 calcNormal(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float e = 0.002;
    return normalize(k.xyy * hull(p + k.xyy * e) + k.yyx * hull(p + k.yyx * e) + k.yxy * hull(p + k.yxy * e) + k.xxx * hull(p + k.xxx * e));
  }
  float shadow(vec3 ro, vec3 rd) {
    float t = 0.03;
    for (int i = 0; i < 64; i++) {
      float h = hull(ro + rd * t);
      if (h < 0.003) return 0.0;
      t += max(h * 0.85, 0.012);
      if (t > 4.0) break;
    }
    return 1.0;
  }
  float occlusion(vec3 p, vec3 n) {
    float o = 0.0;
    for (int i = 1; i <= 4; i++) {
      float h = 0.045 * float(i);
      o += (h - hull(p + n * h)) / h;
    }
    return clamp(1.0 - o * 0.3, 0.0, 1.0);
  }
  vec3 slotRamp(int slot, int b) {
    if (slot == 1) return uTrim[b];
    if (slot == 2) return uMetal[b];
    if (slot == 3) return uGold[b];
    return uShell[b];
  }
  // The hull at p, hit from direction rd: its colour, and the point whose depth it writes (a window writes
  // the far wall of the inside, so the crew behind it shows).
  vec3 shadeHull(vec3 p, vec3 rd, out vec3 pd) {
    pd = p;
    vec3 n = calcNormal(p);
    int light;
    int r = paint(p, partOf(p), light);
    if (r == ${sx}) return uLights[uLightOn[light] > 0.5 ? 1 : 0]; // the beacon is unlit
    if (r == ${ix}) {
      // The hit can stop just short of the surface (the march's epsilon grows with distance), so first
      // step in, then march the inside to the far wall: a window that wrote the front's depth would hide
      // the crew (ship lab: test 1).
      vec3 q = p;
      bool inside = false;
      for (int i = 0; i < 128; i++) {
        float h = hull(q);
        if (!inside) { if (h < 0.0) inside = true; else { q += rd * max(h, 0.003); continue; } }
        if (h > 0.0005) break;
        q += rd * max(-h, 0.006);
      }
      pd = q;
      return uInterior;
    }
    vec3 L = normalize(uLightLocal);
    float lit = dot(n, L);
    if (shadow(p + n * 0.01, L) < 0.5) lit = min(lit, 0.1) - 0.3;
    lit -= (1.0 - occlusion(p, n)) * 0.6;
    int b = lit > 0.7 ? 3 : lit > 0.32 ? 2 : lit > -0.12 ? 1 : 0;
    return slotRamp(r, b);
  }

  void main() {
    vec3 ro = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
    vec3 rd = normalize((uInvModel * vec4(vPosW, 1.0)).xyz - ro);
    vec3 t0 = (BMIN - ro) / rd, t1 = (BMAX - ro) / rd;
    vec3 tmin = min(t0, t1), tmax = max(t0, t1);
    float t = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
    float tf = min(min(tmax.x, tmax.y), tmax.z);
    bool hit = false;
    for (int i = 0; i < 200; i++) {
      float h = scene(ro + rd * t);
      if (h < 0.0015 * (1.0 + t)) { hit = true; break; }
      t += h * 0.85;
      if (t > tf) break;
    }
    if (!hit) discard;
    vec3 p = ro + rd * t, pd = p, c;
    int j;
    float dh = hull(p), df = uFlameOn == 1 ? flameField(p, j) : 1e9;
    if (df < dh) {
      // the thruster flame: unlit, hottest at the nozzle and along its middle as seen
      vec3 A = FLAME_A[j], T = flameTip(j), ax = T - A;
      float len = length(ax);
      vec3 ad = ax / len;
      float u = clamp(dot(p - A, ad) / len, 0.0, 1.0);
      float lat = abs(dot(p - (A + ad * u * len), normalize(cross(rd, ad))));
      float heat = 1.0 - 0.9 * u - 0.6 * clamp(lat / mix(FLAME_R[j], 0.035, u), 0.0, 1.0);
      c = uFlame[heat > 0.5 ? 3 : heat > 0.26 ? 2 : heat > 0.04 ? 1 : 0];
    } else {
      c = shadeHull(p, rd, pd);
    }
    gl_FragColor = vec4(depthFade(c, (uModel * vec4(p, 1.0)).xyz, 1.0), 1.0); // faded by the surface seen
    vec4 clip = uViewProj * (uModel * vec4(pd, 1.0));
    gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  }
`,lP=pt.ship.hull,cP={...pt.ship.cap,trim:pt.ship.cap.shell,metal:pt.ship.cap.shell,interior:pt.ship.cap.shell,flame:pt.ship.cap.shell,lights:pt.ship.cap.shell},hP=n=>{const{lo:t,hi:e}=Jl(n);return new zi(e[0]-t[0],e[1]-t[1],e[2]-t[2]).translate((e[0]+t[0])/2,(e[1]+t[1])/2,(e[2]+t[2])/2)},Eg=new yi,uP=new W,dP=new W;class Ag{constructor(t,e){this.spec=t,this.geometry=hP(t),this.material=Ns(aP(t),{uInvModel:{value:new qt},uModel:{value:new qt},uViewProj:{value:new qt},uLightLocal:{value:new W},uShell:{value:ee(e.shell,4)},uTrim:{value:ee(e.trim,4)},uMetal:{value:ee(e.metal,4)},uGold:{value:ee(e.gold,4)},uInterior:{value:ee(e.interior,1)[0]},uFlame:{value:ee(e.flame,4)},uLights:{value:ee(e.lights,2)},uFlameL:{value:new Array(So).fill(0)},uFlameW:{value:Array.from({length:So},()=>new $t)},uLightOn:{value:new Array(ru).fill(0)},uFlameOn:{value:t.flames.length>0?1:0}},{vertexShader:sf,side:Ve}),this.mesh=new Xe(this.geometry,this.material),this.mesh.onBeforeRender=(i,s,r)=>{this.material.uniforms.uViewProj.value.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse)}}spec;mesh;material;geometry;sync(t){const e=this.material.uniforms,i=this.mesh.matrixWorld;e.uModel.value.copy(i),e.uInvModel.value.copy(i).invert(),i.decompose(uP,Eg,dP),e.uLightLocal.value.copy(ii.uLight.value).applyQuaternion(Eg.invert()),this.spec.flames.forEach((s,r)=>{const o=rb(t,r);e.uFlameL.value[r]=s.len*o.len,e.uFlameW.value[r].set(o.dx,o.dz)}),this.spec.lights.forEach((s,r)=>{e.uLightOn.value[r]=ob(s,t)?1:0})}dispose(){this.material.dispose(),this.geometry.dispose()}}class Kv{group=new $e;idle=new $e;scaled=new $e;hull=null;cap=new Ag(ep,cP);crew=[];shipSpec=null;constructor(){this.scaled.scale.setScalar(Qn),this.group.add(this.idle),this.idle.add(this.scaled),this.cap.mesh.rotation.x=ep.tilt,this.group.visible=!1}get spec(){return this.shipSpec}get riders(){return this.crew}set(t){if(this.clear(),t.length===0)return;const e=this.shipSpec=x0(t.length);this.hull=new Ag(e,lP),this.scaled.add(this.hull.mesh),t.forEach((i,s)=>{const r=e.seats[s];if(!i||!r)return;const o=new oP(eP(i.seed));o.root.position.set(...r.p),o.root.rotation.set(0,r.yaw,0),i.captain&&r.captain&&o.body.add(this.cap.mesh),this.scaled.add(o.root),this.crew.push({rider:i,seat:s,astronaut:o})}),this.group.visible=!0}pose(t,e,i=[0,0,0]){if(!this.hull)return;const s=Us(t,e),r=Math.round(Bn(e)*Ui*Be)/Be;this.group.position.set(s.centre[0]-i[0],s.centre[1]-i[1],s.centre[2]-i[2]),this.group.rotation.set(0,s.yaw,0);const o=p0(r);this.idle.position.y=o.bob*Qn,this.idle.rotation.set(o.pitch,0,o.roll),this.group.updateMatrixWorld(!0),this.hull.sync(r);for(const a of this.crew)a.astronaut.update(r);this.cap.sync(r)}clear(){this.hull&&(this.scaled.remove(this.hull.mesh),this.hull.dispose());for(const t of this.crew)this.scaled.remove(t.astronaut.root),t.astronaut.dispose();this.cap.mesh.removeFromParent(),this.hull=null,this.shipSpec=null,this.crew=[],this.group.visible=!1}dispose(){this.clear(),this.cap.dispose()}}const fP={uFogTeal:{value:Jn(pt.accent.teal[3])}};class pP{constructor(t){this.plan=t;const e=t.territory.cells;this.data=new Float32Array(e*El*4),this.tex=new tc(this.data,e,El,Un,On),this.tex.magFilter=this.tex.minFilter=Ce,this.tex.generateMipmaps=!1,this.uniforms={...fP,uFogOn:{value:0},uFogCells:{value:this.tex},uFogN:{value:e},uFogWin:{value:t.window},uFogPulse:{value:new be(0,1,0,0)},uFogToSurface:{value:new qt}},this.at=t.fileIds.map(()=>({level:2,from:2,kind:0,progress:0})),this.set(this.at,null)}plan;uniforms;data;tex;sky=null;at;draw(t){this.sky=t,t.set(this.at)}set(t,e){this.at=t,kS(this.plan,t,this.data),this.tex.needsUpdate=!0;const i=this.uniforms,s=i.uFogPulse.value;if(e){const r=Fs(this.plan.territory.cells);s.set(r[3*e.cell],r[3*e.cell+1],r[3*e.cell+2],Math.max(1e-4,e.progress))}else s.w=0;i.uFogOn.value=e||t.some(r=>r.level>0||r.kind!==0)?1:0,this.sky?.set(t)}dispose(){this.tex.dispose()}}const mP=512,gP=1.6,Tg=new qt,xP=new W,vP=new W,yP=new W;function _P(n){const t=Math.hypot(n.dir[0],n.dir[1],n.dir[2]),e=[n.dir[0]/t,n.dir[1]/t,n.dir[2]/t],{east:i,north:s}=il(e);Tg.makeBasis(xP.set(i[0],i[1],i[2]).multiplyScalar(n.size*n.stretch),vP.set(e[0],e[1],e[2]).multiplyScalar(n.size*n.flat),yP.set(s[0],s[1],s[2]).multiplyScalar(n.size));const r=K0(n);return Tg.setPosition(e[0]*r,e[1]*r,e[2]*r)}class Bh{constructor(t,e,i){this.src=t,this.material=e,this.group=i,this.build(mP)}src;material;group;mesh;mass;geos;detail="far";build(t){this.mass=new Wo(new Float32Array(t*4),4),this.geos={near:this.src.near.clone(),far:this.src.far.clone(),tiny:this.src.tiny.clone()};for(const e of Object.values(this.geos))e.setAttribute("aMass",this.mass);this.mesh=new $o(this.geos[this.detail],this.material,t),this.mesh.boundingSphere=new ds(new W,gP),this.mesh.count=0,this.mesh.visible=!1,this.group.add(this.mesh)}set(t){let e=!1;if(t.length>this.mass.count){let i=this.mass.count;for(;i<t.length;)i*=2;this.dispose(),this.group.remove(this.mesh),this.build(i),e=!0}for(let i=0;i<t.length;i++){const s=t[i];this.mesh.setMatrixAt(i,_P(s)),s.anchor?this.mass.setXYZW(i,s.anchor[0],s.anchor[1],s.anchor[2],1):this.mass.setXYZW(i,0,0,0,0)}return this.mesh.count=t.length,this.mesh.visible=t.length>0,this.mesh.instanceMatrix.needsUpdate=!0,this.mass.needsUpdate=!0,e}lod(t){this.detail=t,this.mesh.geometry=this.geos[t]}dispose(){for(const t of Object.values(this.geos))t.dispose();this.mesh.dispose()}}class bP{constructor(t,e,i,s){this.geos=i,this.mats=s,this.plan=new HS(t,e),this.cloud=new Bh(i,s.cloud,this.group),this.shadow=this.shadowMesh(),this.teal=new Bh(i,s.teal,this.group),this.mist=new Bh(i,s.mist,this.group)}geos;mats;group=new $e;plan;cloud;teal;mist;shadow;shadowOn=!0;key="";shadowMesh(){const t=new $o(this.geos.far,this.mats.shadow,0);return t.instanceMatrix=this.cloud.mesh.instanceMatrix,t.boundingSphere=this.cloud.mesh.boundingSphere,t.count=0,t.visible=!1,this.group.add(t),t}set(t){const e=t.map(s=>`${s.level}${s.from}${s.kind}${s.progress}`).join(",");if(e===this.key)return;this.key=e;const i=this.plan.at(t);this.cloud.set(i.cloud)&&(this.group.remove(this.shadow),this.shadow.dispose(),this.shadow=this.shadowMesh()),this.teal.set(i.teal),this.mist.set(i.mist),this.shadow.count=this.cloud.mesh.count,this.shadow.visible=this.shadowOn&&this.shadow.count>0}lod(t,e){for(const i of[this.cloud,this.teal,this.mist])i.lod(t);this.shadowOn=e,this.shadow.visible=e&&this.shadow.count>0}dispose(){for(const t of[this.cloud,this.teal,this.mist])t.dispose();this.shadow.dispose()}}function Zv(n){const t=new Wo(new Float32Array(Math.max(1,n)*4).fill(0),4);for(let e=0;e<n;e++)t.setXYZW(e,2,0,0,2);return t}function Cg(n,t){t.forEach((e,i)=>n.setXYZW(i,e.level,e.kind,e.progress,e.from)),n.needsUpdate=!0}const SP=1.2,wP=new W(-.12,.28,.64),MP=.2,EP=`
  in vec3 aNormalL;
  in vec3 aLocal;
  in vec4 aGrid;
  in vec4 aStyle;
  in vec4 aShadow;
  in vec2 aState;
  out vec3 vNormalW;
  out vec3 vNormalL;
  out vec3 vPosW;
  out vec3 vLocal;
  out vec2 vUv;
  flat out vec4 vGrid;
  flat out vec4 vStyle;
  flat out vec4 vShadow;
  flat out float vFlash;
  void main() {
    vNormalW = normal; // written in world space each frame (render/debris.ts)
    vNormalL = aNormalL;
    vUv = uv;
    vLocal = aLocal - aNormalL * 0.02; // just inside the surface, so a face never sits on a scorch-cell boundary
    vGrid = aGrid;
    vStyle = aStyle;
    vShadow = aShadow;
    vFlash = aState.x;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,AP=`
  uniform vec3 uLight;
  uniform vec3 uBands;
  uniform vec3 uMetal[4];
  uniform vec3 uDark;
  uniform vec3 uTeal[4];
  ${_i}
  in vec3 vNormalW;
  in vec3 vNormalL;
  in vec3 vPosW;
  in vec3 vLocal;
  in vec2 vUv;
  flat in vec4 vGrid;
  flat in vec4 vStyle;   // scorch share, cell size (kit units), cell hash offset, outline (1 bright, 2 dim)
  flat in vec4 vShadow;  // the home's centre and radius: a piece behind it, from the light, is in its shadow
  flat in float vFlash;
  // integer-cell hash (cells come from floor(), so the same panel scorches on every frame)
  float cellHash(vec3 c) {
    vec3 p = fract(c * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  // a solar panel's grid line along one face axis: n cells between lines lw wide (both in 0..1 of the face);
  // with no room for a cell (n = 0) the whole face is frame, so a small panel is a grey plate, not a hole in space
  bool onLine(float u, float n, float lw) {
    if (n < 0.5) return true;
    float g = u * n;
    return u < lw || u > 1.0 - lw || min(fract(g), 1.0 - fract(g)) / n < lw * 0.5;
  }
  void main() {
    float d = dot(normalize(vNormalW), uLight);
    int b = d > uBands.z ? 3 : d > uBands.y ? 2 : d > uBands.x ? 1 : 0;
    vec3 oc = vPosW - vShadow.xyz;
    float bq = dot(oc, uLight);
    if (bq < 0.0 && dot(oc, oc) - bq * bq < vShadow.w * vShadow.w) b = 0;
    vec3 cell = floor(vLocal / vStyle.y + 0.5) + vStyle.z;
    vec3 c = uMetal[b];
    if (vStyle.x > 0.0 && cellHash(cell + 17.0) < vStyle.x) c = uDark; // scorched metal
    if (vGrid.z > 0.0 && abs(vNormalL.z) > 0.5 && !onLine(vUv.x, vGrid.x, vGrid.z) && !onLine(vUv.y, vGrid.y, vGrid.w)) c = uDark; // solar cells; the frame and grid stay metal
    if (vFlash > 0.0 && float(b) >= 3.0 - vFlash * 3.0 - 0.01) c = uTeal[b]; // an event: teal fills down from the lit band
    gl_FragColor = vec4(depthFade(c, vPosW, 1.0), 1.0);
  }
`,TP=`
  in vec3 aOutline;
  in vec4 aStyle;
  in vec2 aState;
  uniform float uPxH;
  uniform float uPx;
  out vec3 vPosW;
  flat out float vEdge;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec4 vp = viewMatrix * wp;
    vec3 n = normalize(mat3(viewMatrix) * aOutline);
    float worldPerPx = 2.0 * -vp.z / (projectionMatrix[1][1] * uPxH);
    vp.xyz += n * uPx * worldPerPx;
    vPosW = (inverse(viewMatrix) * vp).xyz;
    vEdge = aStyle.w;
    gl_Position = aState.y > 0.5 ? projectionMatrix * vp : vec4(2.0, 2.0, 2.0, 1.0);
  }
`,CP=`
  uniform vec3 uEdge[2]; // bright, dim
  ${_i}
  in vec3 vPosW;
  flat in float vEdge;
  void main() {
    gl_FragColor = vec4(depthFade(vEdge < 1.5 ? uEdge[0] : uEdge[1], vPosW, 1.0), 1.0);
  }
`,RP=`
  in float aOn;
  out vec3 vPosW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = aOn > 0.5 ? projectionMatrix * viewMatrix * wp : vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 2.0;
  }
`,IP=`
  uniform vec3 uColor;
  ${_i}
  in vec3 vPosW;
  void main() {
    gl_FragColor = vec4(depthFade(uColor, vPosW, 1.0), 1.0);
  }
`;function LP(n){let t;return n.shape==="box"?t=new zi(n.size[0],n.size[1],n.size[2]):(t=new Kd(n.r2??n.r,n.r,n.len,12,1),n.axis!=="y"&&t.rotateZ(-Math.PI/2)),t.translate(n.pos[0],n.pos[1],n.pos[2]),t}function PP(n,t){const e=o=>`${n[3*o].toFixed(4)},${n[3*o+1].toFixed(4)},${n[3*o+2].toFixed(4)}`,i=new Map,s=n.length/3;for(let o=0;o<s;o++){const a=i.get(e(o))??[0,0,0];i.set(e(o),[a[0]+t[3*o],a[1]+t[3*o+1],a[2]+t[3*o+2]])}const r=new Float32Array(n.length);for(let o=0;o<s;o++){const[a,l,c]=i.get(e(o)),h=Math.hypot(a,l,c)||1;r.set([a/h,l/h,c/h],3*o)}return r}const Ms=(n,t)=>new Oi(new Float32Array(n*t),t).setUsage(j1);function DP(n){const[t,e,i,s]=n;return[1-2*(e*e+i*i),2*(t*e-i*s),2*(t*i+e*s),2*(t*e+i*s),1-2*(t*t+i*i),2*(e*i-t*s),2*(t*i-e*s),2*(e*i+t*s),1-2*(t*t+e*e)]}class NP{group=new $e;slots=[];geometry=new en;lightGeometry=new en;meshes;bodyMat;outlineMat;lightMat;constructor(){this.bodyMat=new nn({vertexShader:EP,fragmentShader:AP,uniforms:{...ii,uBands:{value:wP},uMetal:{value:ee(pt.debris.metal,4)},uDark:{value:Jn(pt.debris.metal[0])},uTeal:{value:ee(pt.accent.teal,4)}}}),this.outlineMat=new nn({vertexShader:TP,fragmentShader:CP,side:Ve,uniforms:{...ii,uPxH:{value:180},uPx:{value:SP},uEdge:{value:[Jn(pt.debris.outline.bright),Jn(pt.debris.outline.dim)]}}}),this.lightMat=new nn({vertexShader:RP,fragmentShader:IP,uniforms:{...ii,uColor:{value:Jn(pt.debris.light)}}});const t=new Xe(this.geometry,this.bodyMat),e=new Xe(this.geometry,this.outlineMat),i=new Yd(this.lightGeometry,this.lightMat);for(const s of[t,e,i])s.frustumCulled=!1,s.matrixAutoUpdate=!1,this.group.add(s);this.meshes={body:t,outline:e,lights:i},this.set([])}get entries(){return this.slots.map(t=>t.entry)}set(t){const e=[],i=[],s=[],r=[],o=[],a=[],l=[];this.slots=t.map(f=>{const p=f.piece,v=p.frags.map(m=>{const g=e.length/3,_=[],E=[];for(const M of p.parts){if(M.frag!==m.id)continue;const x=LP(M),y=x.getAttribute("position"),R=x.getAttribute("normal"),C=x.getAttribute("uv"),I=e.length/3+_.length/3;for(let D=0;D<y.count;D++)_.push(y.getX(D),y.getY(D),y.getZ(D)),E.push(R.getX(D),R.getY(D),R.getZ(D)),s.push(C.getX(D),C.getY(D)),o.push(...M.shape==="box"&&M.grid?M.grid:[0,0,0,0]),a.push(p.scorch,p.cell,p.hashOff,p.outline==="bright"?1:2);const L=x.getIndex();for(let D=0;D<L.count;D++)l.push(I+L.getX(D));x.dispose()}const w=PP(_,E);r.push(..._);const T=new Float32Array(_.length);for(let M=0;M<_.length;M+=3)for(let x=0;x<3;x++)T[M+x]=_[M+x]-m.centre[x];return e.push(...T),i.push(...E),{start:g,count:_.length/3,pos:T,nrm:Float32Array.from(E),out:w,edge:p.outlineFrags.includes(m.id)}});return{entry:f,spans:v,lights:[]}});let c=0;for(const f of this.slots){const p=f.entry.piece;f.lights=p.lights.map(v=>{const m=p.frags.findIndex(_=>_.id===v.frag),g=p.frags[m].centre;return{light:v,frag:m,rel:[v.pos[0]-g[0],v.pos[1]-g[1],v.pos[2]-g[2]],at:c++}})}const h=e.length/3,u=new en,d=new en;u.setIndex(l),u.setAttribute("position",Ms(h,3)),u.setAttribute("normal",Ms(h,3)),u.setAttribute("aOutline",Ms(h,3)),u.setAttribute("aShadow",Ms(h,4)),u.setAttribute("aState",Ms(h,2)),u.setAttribute("aNormalL",new ye(i,3)),u.setAttribute("uv",new ye(s,2)),u.setAttribute("aLocal",new ye(r,3)),u.setAttribute("aGrid",new ye(o,4)),u.setAttribute("aStyle",new ye(a,4)),d.setAttribute("position",Ms(c,3)),d.setAttribute("aOn",Ms(c,1)),this.geometry.dispose(),this.lightGeometry.dispose(),this.geometry=u,this.lightGeometry=d,this.meshes.body.geometry=u,this.meshes.outline.geometry=u,this.meshes.lights.geometry=d,this.group.visible=this.slots.length>0}pose(t,e,i,s,r=null){if(this.group.visible=this.slots.length>0,this.slots.length===0)return;this.outlineMat.uniforms.uPxH.value=i;const o=Bn(e),a=this.geometry,l=a.getAttribute("position").array,c=a.getAttribute("normal").array,h=a.getAttribute("aOutline").array,u=a.getAttribute("aShadow").array,d=a.getAttribute("aState").array,f=this.lightGeometry.getAttribute("position").array,p=this.lightGeometry.getAttribute("aOn").array;for(const v of this.slots){const{piece:m,sweep:g}=v.entry,_=Os(t,m.home,e),E=g===null?null:Kw((e-g)/Be);if(!_||E?.gone){this.collapse(v,l,u,d,p);continue}const w=_.centre[0]-s[0],T=_.centre[1]-s[1],M=_.centre[2]-s[2],x=Jw(m,o,E),y=E?E.flash:m.id===r?MP:0,R=x.map(C=>DP(jw(au(...C.tumble),au(...C.spin))));v.spans.forEach((C,I)=>{const L=x[I],D=R[I],P=m.scale*L.scale,B=w+L.centre[0],H=T+L.centre[1],z=M+L.centre[2],et=!E&&C.edge?1:0;for(let X=0;X<C.count;X++){const q=3*(C.start+X),Z=3*X,dt=C.pos[Z]*P,Mt=C.pos[Z+1]*P,K=C.pos[Z+2]*P;l[q]=B+D[0]*dt+D[1]*Mt+D[2]*K,l[q+1]=H+D[3]*dt+D[4]*Mt+D[5]*K,l[q+2]=z+D[6]*dt+D[7]*Mt+D[8]*K;const lt=C.nrm[Z],k=C.nrm[Z+1],nt=C.nrm[Z+2];c[q]=D[0]*lt+D[1]*k+D[2]*nt,c[q+1]=D[3]*lt+D[4]*k+D[5]*nt,c[q+2]=D[6]*lt+D[7]*k+D[8]*nt;const V=C.out[Z],rt=C.out[Z+1],Ct=C.out[Z+2];h[q]=D[0]*V+D[1]*rt+D[2]*Ct,h[q+1]=D[3]*V+D[4]*rt+D[5]*Ct,h[q+2]=D[6]*V+D[7]*rt+D[8]*Ct;const ot=4*(C.start+X);u[ot]=w,u[ot+1]=T,u[ot+2]=M,u[ot+3]=_.radius;const Pt=2*(C.start+X);d[Pt]=y,d[Pt+1]=et}});for(const C of v.lights){const I=x[C.frag],L=R[C.frag],D=m.scale*I.scale,[P,B,H]=[C.rel[0]*D,C.rel[1]*D,C.rel[2]*D];f[3*C.at]=w+I.centre[0]+L[0]*P+L[1]*B+L[2]*H,f[3*C.at+1]=T+I.centre[1]+L[3]*P+L[4]*B+L[5]*H,f[3*C.at+2]=M+I.centre[2]+L[6]*P+L[7]*B+L[8]*H,p[C.at]=!E&&Zw(C.light,o)?1:0}}for(const v of["position","normal","aOutline","aShadow","aState"])a.getAttribute(v).needsUpdate=!0;this.lightGeometry.getAttribute("position").needsUpdate=!0,this.lightGeometry.getAttribute("aOn").needsUpdate=!0}collapse(t,e,i,s,r){for(const o of t.spans)for(let a=0;a<o.count;a++)e.fill(0,3*(o.start+a),3*(o.start+a)+3),i.fill(0,4*(o.start+a),4*(o.start+a)+4),s.fill(0,2*(o.start+a),2*(o.start+a)+2);for(const o of t.lights)r[o.at]=0}spheres(t,e){const i=Bn(e);return this.slots.map(({entry:{piece:s,sweep:r}})=>{const o=Os(t,s.home,e);if(!o||r!==null&&e>=r)return null;const a=Ld(s.orbit,i);return{centre:[o.centre[0]+a[0],o.centre[1]+a[1],o.centre[2]+a[2]],radius:s.bound}})}sweeping(t){return this.slots.some(e=>e.entry.sweep!==null&&t<e.entry.sweep+Math.ceil(En.end*Be))}dispose(){this.geometry.dispose(),this.lightGeometry.dispose(),this.bodyMat.dispose(),this.outlineMat.dispose(),this.lightMat.dispose()}}const ue=pt.world,Jv={float:0,mass:2,size:1,lift:1,strays:0,flat:.6,stretch:1,fissure:!1},kP={...Jv,ramp:ue.spore,cover:.27,gain:.62,float:.05,mass:2.2,size:.7,lift:1.1,strays:.05},FP={...Jv,ramp:ue.ash,cover:.08,gain:.3,size:.45,lift:.3,flat:.3,stretch:3,fissure:!0},OP={lush:{id:Tn.lush,ramps:[ue.ocean,ue.land,ue.cap,ue.glow],sea:[.47,.55],weather:null,haze:null},ocean:{id:Tn.ocean,ramps:[ue.water,ue.land,ue.cap,ue.glow],sea:[.7,.73],weather:null,haze:ue.haze.ocean},ice:{id:Tn.ice,ramps:[ue.ice,ue.crevasse,ue.water,ue.glow],sea:[.5,.5],weather:null,haze:ue.haze.ice},toxic:{id:Tn.toxic,ramps:[ue.sludge,ue.toxic,ue.fungus,ue.glow],sea:[.5,.56],weather:kP,haze:ue.haze.toxic},desert:{id:Tn.desert,ramps:[ue.sand,ue.rock,ue.cap,ue.glow],sea:[.5,.5],weather:null,haze:null},lava:{id:Tn.lava,ramps:[ue.crust,ue.crust,ue.ash,ue.glow],sea:[.5,.5],weather:FP,haze:null}},Rg=new Jo(1,72,48),io={nearPx:48,shadowMinPx:16,tinyPx:24},jv=n=>{const t=n.getAttribute("position"),e=n.getAttribute("normal");for(let i=0;i<t.count;i++)e.setXYZ(i,t.getX(i),t.getY(i),t.getZ(i));return n},Ig=new nc(1,1),Lg=jv(new nc(1,0)),UP=jv(new Zd(1,0)),Qv=new Jo(1,20,14),BP=3200,zP=n=>{const{max:t,from:e,to:i}=un.lift;return t*(1-vE.clamp((n-e)/(i-e),0,1))};function ty(n){return Array.from({length:n},(t,e)=>{const i=1-(e+.5)/n*2,s=Math.sqrt(1-i*i),r=e*2.39996;return[Math.cos(r)*s,i,Math.sin(r)*s]})}const ey=(n,t)=>[...n].sort((e,i)=>i-e)[Math.round(t*n.length)];function ny(n,t){const e=new Map;return i=>{const s=i.join(",");let r=e.get(s);return r===void 0&&e.set(s,r=ES(i,n,t)),r}}function Pg({freq:n,pool:t},e){const i=ny(e,t.scale);return ey(ty(3e3).map(s=>i(wS(s[0]*n+e[0],s[1]*n+e[1],s[2]*n+e[2]))),t.share)}const ho=n=>new W(n[0],n[1],n[2]);function WP(n){const t=OP[n.look],e=new $e,i=new $e;i.scale.setScalar(n.radius),e.add(i);const s=Fr(n.seed*7919+13),r=[s()*50,s()*50,s()*50],[o,a]=t.sea,l=o+s()*(a-o),c=zP(n.radius),h=n.look==="lava"?Pg(un.lava,r):n.look==="ice"?Pg(un.ice,[r[1],r[2],r[0]]):9,[u,d,f,p]=t.ramps,v=new pP(NS(n.surface)),m=Ns(jR,{...v.uniforms,uBiome:{value:t.id},uA:{value:ee(u,5)},uB:{value:ee(d,5)},uC:{value:ee(f,5)},uG:{value:ee(p,3)},uSeedOff:{value:ho(r)},uSea:{value:l},uPoolCut:{value:h},uCrackLift:{value:c},uBands:{value:new W(.2,.58,.86)},uLavaTime:{value:new $t(1,0)}}),g=new $e,_=new Xe(Rg,m);g.add(_),i.add(g);const E=[m,v];let w=null;if(t.haze){const q=Ns(s3,{...v.uniforms,uHaze:{value:ee([t.haze],1)[0]}});w=new Xe(Rg,q),w.scale.setScalar(1.06),i.add(w),E.push(q)}const T={value:new W},M={value:n.radius},x={value:new qt},y={value:new W(-.3,.12,.42)},R=(q,Z,dt=0)=>Ns(i3,{...v.uniforms,uRadius:M,uSmoke:{value:dt},uRamp:{value:ee(q,4)},uCenter:T,uBands:y,uFogSky:{value:Z}},{vertexShader:n3}),C=q=>new nn({vertexShader:t3,fragmentShader:e3,side:pi,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{...m.uniforms,uCenter:T,uRadius:M,uToSurface:x,uFogSky:{value:q},uShadowReach:{value:QR}}}),I=new $e;i.add(I);let L=null,D=null,P=null;if(t.weather){const q=$P(t.weather,n.seed,s,r,h,c),Z=R(t.weather.ramp,0,t.weather.fissure?1:0),dt=Ig.clone(),Mt=Lg.clone();if(dt.setAttribute("aMass",q.mass),Mt.setAttribute("aMass",q.mass),P={near:dt,far:Mt},L=new $o(Mt,Z,q.matrices.length),q.matrices.forEach((K,lt)=>L.setMatrixAt(lt,K)),L.computeBoundingSphere(),I.add(L),E.push(Z,dt,Mt,L),!t.weather.fissure){const K=C(0);D=new $o(Mt,K,0),D.instanceMatrix=L.instanceMatrix,D.count=L.count,D.boundingSphere=L.boundingSphere,I.add(D),E.push(K,D)}}const B={cloud:R(pt.world.cloud,1),teal:R(pt.accent.teal,1),mist:R(pt.fog.mist,1),shadow:C(1)},H=new bP(v.plan,n.seed,{near:Ig,far:Lg,tiny:UP},B);g.add(H.group),v.draw(H),E.push(...Object.values(B),H);let z=null,et=null;if(n.moons.length>0){const q=bv(pt.world.moonBody),Z=Qv.clone();et=Zv(n.moons.length),Z.setAttribute("aFog",et),z=Sv(q,n.moons.length,Bl(n),Z),e.add(z),E.push(q,Z,z)}function X(q,Z,dt){e.position.set(Z[0],Z[1],Z[2]),L&&P&&(L.geometry=dt>=io.nearPx?P.near:P.far,D&&(D.geometry=L.geometry,D.visible=dt>=io.shadowMinPx)),H.lod(dt>=io.nearPx?"near":dt>=io.tinyPx?"far":"tiny",dt>=io.shadowMinPx);const Mt=Ni(q,os.surface);g.rotation.y=-Mt,I.rotation.y=-Ni(q,os.clouds);const K=Ni(q,os.lava);m.uniforms.uLavaTime.value.set(Math.cos(K),Math.sin(K)),z&&wv(z,n.moons.map(lt=>zl(lt,q)),Ho),T.value.copy(e.position),e.updateMatrixWorld(!0),x.value.copy(_.matrixWorld).invert(),v.uniforms.uFogToSurface.value.copy(x.value)}return{model:n,root:e,fog:v,moonFog:et,update:X,dispose:()=>{for(const q of E)q.dispose()}}}function $P(n,t,e,i,s,r){const o=[],a=[];let l=-1;const c=(y,R,C,I,L)=>{if(o.length>=BP)return;const D=go(y),{east:P,north:B}=il(D),H=new qt().makeBasis(ho(P).multiplyScalar(R*L),ho(D).multiplyScalar(R*I),ho(B).multiplyScalar(R));H.setPosition(ho(D).multiplyScalar(1+n.float+R*I*(.75+C*.5))),a.push(l),o.push(H)},h=(y,R,C,I,L,D)=>{c(y,R,C,L,D);const{east:P,north:B}=il(go(y));for(let H=0;H<I;H++){const z=e()*Math.PI*2,et=R*(.9+e()*.5),X=Math.cos(z)*et*1.4*D,q=Math.sin(z)*et*.7;c([y[0]+P[0]*X+B[0]*q,y[1]+P[1]*X+B[1]*q,y[2]+P[2]*X+B[2]*q],R*(.5+e()*.25),C*.5,L,D)}},u=Math.min(1,n.cover*n.gain),d=n.fissure?4e3:Math.round(1500/n.size**2),f=ty(d);let p;if(n.fissure){const{freq:y,cut:R,half:C,tip:I,pool:L}=un.lava,D=ts(t*23+3),P=ny(i,L.scale);p=f.map(B=>{const{edge:H,own:z,across:et}=MS(B[0]*y+i[0],B[1]*y+i[1],B[2]*y+i[2]),X=[z,et].filter(q=>P(q)>s).length;return X===2||X===0&&TS(AS(B,y,i),R,r)*C<I?-1:1-H/y*8+(D(B[0]*1.6,B[1]*1.6,B[2]*1.6)-.5)*.25})}else{const y=ts(t*31+5),R=ts(t*17+9),C=n.mass;p=f.map(I=>Math.max(y(I[0]*C+4,I[1]*C,I[2]*C),R(I[0]*.9,I[1]*6+2,I[2]*.9)))}const v=u>0?ey(p,Math.min(u,(d-1)/d))-.012:1/0,m=n.fissure?[]:f.map((y,R)=>R).filter(y=>p[y]-v>.012),g=new Map(m.map(y=>[y,y])),_=y=>{for(;g.get(y)!==y;)g.set(y,g.get(g.get(y))),y=g.get(y);return y},E=Math.cos(1.8*Math.sqrt(4*Math.PI/d));for(let y=0;y<m.length;y++)for(let R=y+1;R<m.length;R++)dn(f[m[y]],f[m[R]])>E&&g.set(_(m[y]),_(m[R]));const w=new Map,T=[];for(const y of m){const R=_(y);w.has(R)||(w.set(R,T.length),T.push([])),w.set(y,w.get(R)),T[w.get(R)].push(y)}for(let y=0;y<d;y++){const R=p[y]-v,C=[(e()-.5)*.05,(e()-.5)*.05,(e()-.5)*.05],I=f[y],L=[I[0]+C[0],I[1]+C[1],I[2]+C[2]];if(l=w.get(y)??-1,n.fissure){if(R<=.012)continue;l=-1;const{east:D}=il(I),P=(.022+e()*.014)*n.size*2,B=2+Math.floor(e()*3);for(let H=0;H<=B;H++){const z=H*P*n.stretch*1.1;c([I[0]+D[0]*z,I[1]+D[1]*z,I[2]+D[2]*z],P*(1-H*.22),n.lift*(1+H*.4),n.flat,n.stretch)}}else if(R>.012){const D=Math.min(1,R*7);f[y]=L,h(L,(.058+D*.04+e()*.01)*n.size,(.2+D*.9)*n.lift,D<.35?2+Math.floor(e()*2):1,n.flat,n.stretch)}else R>-.08&&e()<n.strays&&(T.push([y]),l=T.length-1,f[y]=L,h(L,(.026+e()*.012)*n.size,.3*n.lift,2+Math.floor(e()*2),n.flat,n.stretch))}const M=(n.fissure?[]:T).map(y=>{const R=[0,0,0];for(const D of y){const P=f[D];R[0]+=P[0],R[1]+=P[1],R[2]+=P[2]}const C=go(R),I=Math.acos(Math.min(1,Math.min(...y.map(D=>dn(f[D],C))))),L=1+n.float-Math.min(.5,Math.max(.06,I*1.1));return[C[0]*L,C[1]*L,C[2]*L]}),x=new Wo(new Float32Array(o.length*4),4);for(let y=0;y<o.length;y++){const R=M[a[y]];R?x.setXYZW(y,R[0],R[1],R[2],1):x.setXYZW(y,0,0,0,0)}return{matrices:o,mass:x}}const GP=new Jo(1,48,32),HP=900,zh=500;function VP(){const n=Fr(4242),t=[],e=[];for(let o=0;o<HP;o++){const a=n()*2-1,l=n()*Math.PI*2,c=Math.sqrt(1-a*a);t.push(Math.cos(l)*c*zh,a*zh,Math.sin(l)*c*zh);const h=n();e.push(h<.8?0:h<.96?1:2)}const i=new en;i.setAttribute("position",new ye(t,3)),i.setAttribute("aShade",new ye(e,1));const s=new nn({vertexShader:r3,fragmentShader:o3,depthWrite:!1,uniforms:{uRamp:{value:ee(pt.world.stars,3)}}}),r=new Yd(i,s);return r.renderOrder=-1,r.frustumCulled=!1,r}class XP{scene=new Ju;camera=new Vn(Xo,Wl,Tr,Z_);planets;fleet=new Yv;beacons=new p3;crew=new Kv;debris=new NP;debrisSelected=null;starfield=VP();starMat;star;moonlets;moonletFog;fog=null;fogEvents=[];fogDirty=!0;disposables=[];depth;current;get model(){return this.current}constructor(t){if(this.current=t,this.depth=jf(t),this.scene.add(this.starfield),this.scene.add(this.fleet.group),this.scene.add(this.beacons.points),this.scene.add(this.crew.group),this.scene.add(this.debris.group),this.disposables.push(this.starfield.geometry,this.starfield.material),this.starMat=Ns(KR,{uDisc:{value:ee(pt.world.starDisc,5)},uCorona:{value:ee(pt.world.starCorona,2)},uChurn:{value:new $t(1,0)},uSpin:{value:new $t(1,0)}},{side:Ve}),this.star=new Xe(GP,this.starMat),this.star.scale.setScalar(t.star.radius*Ti.span),this.scene.add(this.star),this.disposables.push(this.starMat),t.star.moonlets.length>0){const e=bv(pt.world.moonBody),i=t.star.moonlets[0].orbit,s=Qv.clone();this.moonletFog=Zv(t.star.moonlets.length),s.setAttribute("aFog",this.moonletFog),this.moonlets=Sv(e,t.star.moonlets.length,i+mo,s),this.scene.add(this.moonlets),this.disposables.push(e,s,this.moonlets)}else this.moonlets=null,this.moonletFog=null;this.planets=t.planets.map(e=>{const i=WP(e);return this.scene.add(i.root),i})}setCrew(t){this.crew.set(t),this.refit()}startExtras(){return[...Lw(this.model,this.crew.spec),...Xw(this.model)]}refit(){this.depth=jf(this.model,$l(this.model,this.startExtras()))}setDebris(t){this.debris.set(t);const e=Vw(this.current,t.map(i=>i.piece.home));e!==this.current&&(this.current=e,this.refit())}fileIds(){return[...this.model.planets.flatMap(t=>[...t.surface.settlements.map(e=>e.fileId),...t.moons.map(e=>e.fileId)]),...this.model.star.moonlets.map(t=>t.fileId)]}setFog(t,e){this.fog=t,this.fogEvents=e,this.fogDirty=!0}poseFog(t){if(!this.fogDirty&&this.fogEvents.length===0)return;const e=Ml(this.fog),i=new Map(this.fogEvents.map(r=>[r.fileId,r])),s=r=>DS(e(r),i.get(r),t);for(const r of this.planets){const o=r.model.moons.map(a=>a.fileId);r.fog.set(r.fog.plan.fileIds.map(s),FS(r.fog.plan,i,o,Yl(this.fog,r.model.dirId)?.fogged??null,t)),r.moonFog&&Cg(r.moonFog,o.map(s))}this.moonletFog&&Cg(this.moonletFog,this.model.star.moonlets.map(r=>s(r.fileId))),this.fogDirty=!1}centres(t){return this.model.planets.map(e=>jn(e,t))}spheres(t){return this.model.planets.map(e=>({centre:jn(e,t),radius:e.radius}))}smallBodies(t){return[...this.model.planets.flatMap(i=>i.moons.map(s=>({centre:fn(jn(i,t),zl(s,t)),radius:Ho}))),...this.model.star.moonlets.map(i=>({centre:$f(i,t),radius:mo}))]}pose(t,e,i){const s=e.target,r=Bi(e.yaw,e.pitch),o=Ue(r.back,e.dist);this.camera.position.set(o[0],o[1],o[2]),this.camera.up.set(0,1,0),this.camera.fov=Re(e),this.camera.lookAt(0,0,0),this.camera.updateMatrixWorld(!0),ii.uEye.value.set(o[0],o[1],o[2]),ii.uDepthStretch.value.set(this.depth.squeeze,this.depth.shift),ii.uLight.value.set(...fn(fn(Ue(r.right,pl.x),Ue(r.up,pl.y)),Ue(r.back,pl.z))).normalize(),this.starfield.position.copy(this.camera.position),this.poseFog(t);const a=_n([0,0,0],s);this.star.position.set(a[0],a[1],a[2]);const l=this.centres(t);this.planets.forEach((u,d)=>{const f=l[d],p=Ge(e,f);u.update(t,_n(f,s),p?Rn(u.model.radius,p.depth,Re(e))*(i/2):0)}),this.fleet.pose(this.model,t,Re(e),i,s),this.crew.pose(this.model,t,s),this.debris.pose(this.model,t,i,s,this.debrisSelected),this.beacons.pose(this.model,t,i,s);const c=Ni(t,os.starChurn),h=Ni(t,os.starSpin);this.starMat.uniforms.uChurn.value.set(Math.cos(c),Math.sin(c)),this.starMat.uniforms.uSpin.value.set(Math.cos(h),Math.sin(h)),this.moonlets&&(this.moonlets.position.set(a[0],a[1],a[2]),wv(this.moonlets,this.model.star.moonlets.map(u=>$f(u,t)),mo))}dispose(){this.fleet.dispose(),this.crew.dispose(),this.debris.dispose(),this.beacons.dispose();for(const t of this.planets)t.dispose();for(const t of this.disposables)t.dispose()}}const qP=.015,qa=50,YP=8,Wh=3,Dg=48,KP=dL.map(n=>n===null?null:[1,3,5].map(t=>parseInt(n.slice(t,t+2),16))),ZP=.015,Ng=[],ur=(n,t)=>Fv(n.model.star.radius,t),$h=(n,t)=>Dw(n.model,n.crew.spec,t),kg=(n,t)=>t.some(e=>n.x<e.x+e.w&&e.x<n.x+n.w&&n.y<e.y+e.h&&e.y<n.y+n.h);class JP{pass;labels;system=null;fogs=new US;lastFrame=0;reduced=!1;calm=!1;onHomeMoved;onFog;drones=[];dronesHead=null;layoutHead=null;droneCalls=0;selectedDrone=null;crewSeats=[];crewHead=null;crewExtra=0;crewCalls=0;selectedPerson=null;selectedName="";debris=new fM;beaconView=null;beaconHead=null;coView=null;coHead=null;coIndex=null;focusFile=null;focusSince=0;arrows=[];depthFade=!0;showHelp=!0;showInfo=!0;covered=()=>[];constructor(t,e){this.pass=new EL(t),this.labels=new EM(e)}get model(){return this.system?.model??null}get beacons(){const t=this.system?.model;return t&&this.beaconView&&this.beaconHead===this.layoutHead?sa(this.beaconView,t):null}chainHomes=[];setChain(t){this.chainHomes=t??[]}get coChange(){return this.coView&&this.coHead===this.layoutHead?this.coView:null}get fog(){return this.fogs.fog}get fogChange(){return this.fogs.change}get fogNotice(){return this.fogs.fog?null:this.fogs.mismatch?"the fog and the layout come from different scans":"no fog view"}set reducedMotion(t){this.reduced=t,this.settleOneShots(t)}set noFlashes(t){this.calm=t,this.settleOneShots(t)}get oneShots(){return!this.reduced&&!this.calm}settleOneShots(t){t&&this.fogs.settle()&&this.pushFog(),t&&this.debris.settle(this.system,this.layoutHead)}fogTicket(){return this.fogs.ticket()}applyFog(t,e){return this.fogs.hold(t,e)?!1:this.applyWith(t,e,this.oneShots)}applyWith(t,e,i){return this.fogs.apply(t,e,this.system?.fileIds()??[],this.lastFrame,i)?(this.pushFog(),this.onFog?.(this.fogs.fog),!0):!1}pushFog(){this.system?.setFog(this.fogs.fog,this.fogs.events)}async load(t,e=null,i={}){const s=i.ticket??this.fogTicket(),r=i.animate!==!1&&this.oneShots,o=t.source.head,a=new XP(o_(t));let l;try{const u=this.kept(o);a.fleet.set(u.drones),a.setCrew(u.seats),a.beacons.set(sa(u.beacons,a.model).spots),l=this.debris.stage(a,o),a.pose(0,$l(a.model),this.pass.height),this.pass.takeShaderErrors(),a.scene.traverse(p=>{p.visible=!0}),await this.pass.renderer.compileAsync(a.scene,a.camera),this.pass.compileOverlay();for(const p of this.pass.renderer.info.programs??[])p.getUniforms();const d=this.pass.takeShaderErrors();if(d.length>0)throw new ge("The view could not compile its shaders.",d);const f=this.kept(o);f.drones!==u.drones&&a.fleet.set(f.drones),f.seats!==u.seats&&a.setCrew(f.seats),f.beacons!==u.beacons&&a.beacons.set(sa(f.beacons,a.model).spots)}catch(u){throw a.dispose(),u}l(),this.system?.dispose(),this.system=a,this.layoutHead=o,this.coIndex=this.coView&&this.coHead===this.layoutHead?vg(this.coView,a.model):null;const c=this.fogs.setLayout(t.source.head,r);this.pushFog();const h=this.fogs.answer(e,s);!this.applyWith(h.fog,h.ticket,r)&&c&&this.onFog?.(null)}kept(t){return{drones:this.dronesHead===t?this.drones:Ng,seats:this.crewHead===t?this.crewSeats:Ng,beacons:this.beaconHead===t?this.beaconView:null}}async setDrones(t,e,i=()=>!0){const s=this.system,r=++this.droneCalls;if(!s)return this.drones=t,this.dronesHead=e,!0;if(e!==this.layoutHead)return!1;const o=new Yv;try{if(t.length>0){o.set(t),this.pass.takeShaderErrors(),o.group.traverse(l=>{l.visible=!0}),await this.pass.renderer.compileAsync(o.group,s.camera);for(const l of this.pass.renderer.info.programs??[])l.getUniforms();const a=this.pass.takeShaderErrors();if(a.length>0)throw new ge("The view could not compile the drone shader.",a)}if(this.system!==s||e!==this.layoutHead||r!==this.droneCalls||!i())return!1;s.fleet.set(t)}finally{o.dispose()}return this.drones=t,this.dronesHead=e,!0}async setCrew(t,e,i,s=()=>!0){const r=this.system,o=++this.crewCalls;if(!r)return this.crewSeats=t,this.crewExtra=e,this.crewHead=i,!0;if(i!==this.layoutHead)return!1;const a=new Kv;try{if(t.length>0){a.set(t),a.pose(r.model,this.lastFrame),this.pass.takeShaderErrors(),a.group.traverse(c=>{c.visible=!0}),await this.pass.renderer.compileAsync(a.group,r.camera);for(const c of this.pass.renderer.info.programs??[])c.getUniforms();const l=this.pass.takeShaderErrors();if(l.length>0)throw new ge("The view could not compile the crew's ship.",l)}if(this.system!==r||i!==this.layoutHead||o!==this.crewCalls||!s())return!1;r.setCrew(t)}finally{a.dispose()}return this.crewSeats=t,this.crewExtra=e,this.crewHead=i,!0}setDebris(t,e,i={}){const s=this.system?.model,r=this.debris.set(this.system,this.layoutHead,t,e,this.lastFrame,i.animate!==!1&&this.oneShots);return r&&this.system&&this.system.model!==s&&this.onHomeMoved?.(),r}setBeacons(t,e){const i=this.system;return i&&e!==this.layoutHead?!1:(this.beaconView=t,this.beaconHead=e,i?.beacons.set(sa(t,i.model).spots),!0)}setCoChange(t,e){const i=this.system;return i&&e!==this.layoutHead?!1:(this.coView=t,this.coHead=e,this.coIndex=i&&t?vg(t,i.model):null,!0)}coChangeLines(t){const e=this.system?.model;return e?QI(this.coIndex,e,this.focusOf(t),this.coView?.dismissed??0):[]}arrowAt(t,e){const i=this.pass.canvas.getBoundingClientRect();if(i.width===0||i.height===0)return null;const s=t*(this.pass.canvas.width/i.width),r=e*(this.pass.canvas.height/i.height);return this.arrows.find(o=>s>=o.box.x&&s<o.box.x+o.box.w&&r>=o.box.y&&r<o.box.y+o.box.h)?.body??null}focusOf(t){return ZI(this.coIndex,t,this.focusFile)}resize(t,e,i,s){this.pass.resize(t,Math.floor(e*s),Math.floor(i*s),s);const r=this.pass.canvas;this.labels.resize(r.width,r.height,r.style.width,r.style.height,this.pass.scale)}infoEnd(t){const e=this.system?.model;if(!e)return 0;const i=this.labels.px;return 2*i+Cl(e,t,this.fogs.fog,this.beacons).length*cu(i)}draw(t,e,i){const s=this.system;if(!s)throw new Error("nothing loaded");ii.uDepthOn.value=this.depthFade,this.lastFrame=t,this.fogs.prune(t)&&this.pushFog(),this.debris.prepare(s,this.layoutHead,t)&&this.onHomeMoved?.(),s.pose(t,e,this.pass.height);const r=this.pass.scale,o=this.labels.px,a=bL({model:s.model,index:this.coIndex,focus:this.focusOf(i),frame:t,pose:e,W:this.pass.width,H:this.pass.height,textW:f=>as(f)*o/r}),l=this.chainHomes.flatMap(f=>f==="star"?[-1]:[s.model.planets.findIndex(p=>p.dirId===f)].filter(p=>p>=0));if(l.length>1){const f=ML({model:s.model,bodies:l,frame:t,pose:e,W:this.pass.width,H:this.pass.height});a.lines.push(...f.map(p=>({...p,rank:p.rank+a.lines.length})))}const c=this.labelsFor(s,t,e,i,a),h=c.map(f=>{const p=Xs(f,o);return{x:p.x/r,y:p.y/r,w:p.w/r,h:p.h/r}}),u=Math.max(0,t-this.focusSince)/Be,d=this.pass.render(s.scene,s.camera,f=>{const p=wL(a,{pixels:f,W:this.pass.width,H:this.pass.height,labels:h,since:u,reduced:this.reduced,frame:t});if(!p)return null;const v=new Uint8Array(p.length*4);return p.forEach((m,g)=>{const _=KP[m];_&&(v.set(_,4*g),v[4*g+3]=255)}),v});return this.labels.draw(c),d}labelsFor(t,e,i,s,r){const o=this.pass.canvas.width,a=this.pass.canvas.height,l=this.labels.px,c=cu(l),{ink:h,accent:u,dim:d}=Kt,f=[],p=this.beacons,v=this.covered();this.showInfo&&Cl(t.model,s,this.fogs.fog,p).forEach((x,y)=>f.push({text:x,x:2*l,y:2*l+y*c,align:"left",colour:y===0&&s!==null?u:h})),this.showHelp&&f.push({text:LM,x:2*l,y:a-c,align:"left",colour:d}),f.push(...this.clear(this.noteLabels(t,e,i,s,p,a,c),v,o,a));const m=this.droneLabels(t,e,i,o,a,2*l,YP).map(x=>this.clear([x],v,o,a)[0]),g=xg(i,t.spheres(e),ur(t,e),o,a,2*l,qa-f.length-m.length).map(x=>{const y={text:t.model.planets[x.i].path,x:x.x,y:x.y,align:"centre",colour:h};if(!kg(Xs(y,l),v))return x;const[R]=this.clear([y],v,o,a);return{...x,x:R.x,y:R.y}}),_=this.coLabels(t,i,r,g,o,a,l,c,v),E=new Set([s,...r.lines.map(x=>x.body)]),w=qa-f.length-m.length-_.length;g.forEach((x,y)=>{(y<w||E.has(x.i))&&f.push({text:t.model.planets[x.i].path,x:x.x,y:x.y,align:"centre",colour:x.i===s?u:h})});const T=x=>({text:x.text,x:x.x,y:x.y,align:x.align,colour:x.colour});f.push(..._.slice(0,Math.max(0,qa-f.length-m.length)).map(T),...m),f.push(...this.crewLabels(t,e,i,o,a,l).map(x=>this.clear([x],v,o,a)[0])),f.push(...this.debris.labels(t,e,i,o,a,l).slice(0,Math.max(0,qa-f.length)).map(x=>this.clear([x],v,o,a)[0]));const M=this.pass.scale;return this.arrows=r.arrows.map((x,y)=>{const R={x:x.box.x*M,y:x.box.y*M,w:x.box.w*M,h:x.box.h*M},C=_.find(P=>P.arrow===y),I=C?Xs(C,l):R,L=Math.min(R.x,I.x),D=Math.min(R.y,I.y);return{body:x.body,box:{x:L-l,y:D-l,w:Math.max(R.x+R.w,I.x+I.w)-L+2*l,h:Math.max(R.y+R.h,I.y+I.h)-D+2*l}}}),f}coLabels(t,e,i,s,r,o,a,l,c){if(!this.coIndex)return[];const{ink:h,dim:u,accent:d}=Kt,f=this.pass.scale,p=[],v=w=>{if(w>=0){const M=s.find(x=>x.i===w);return M?{x:M.x,y:M.y+l}:null}const T=Ge(e,[0,0,0]);return T?{x:(T.x+1)/2*r,y:(1-T.y)/2*o+Rn(t.model.star.radius,T.depth,Re(e))*(o/2)+2*a}:null},m=(w,T)=>{if(!w)return;const M=T.map(([x,y],R)=>({text:x,x:w.x,y:w.y+R*l,align:"centre",colour:y}));p.push(...M.some(x=>kg(Xs(x,a),c))?this.clear(M,c,r,o):M)},g=i.focus,_=g?.file?this.coIndex.files.get(g.file):void 0;if(g){const w=_&&_.spot?.body===g.planet?[[Ha(_.path),d],...i.named.map(T=>[`with ${Ha(T.path)}`,u])]:[];if(i.tests&&w.push(["tests usually change with this",u]),m(v(g.planet),w),i.byFile)for(const T of i.lines)i.arrows.some(M=>M.body===T.body)||m(v(T.body),T.files.map(M=>[Ha(M.path),u]))}i.arrows.forEach((w,T)=>{const M=i.byFile?`${Ha(w.files[0].path)}${w.files.length>1?` +${w.files.length-1}`:""}`:w.body<0?"the star":t.model.planets[w.body].path,x=as(M)*a,[y,R,C,I]=[w.box.x*f,w.box.y*f,w.box.w*f,w.box.h*f],L=R+I/2-(l-2*a)/2,D=w.edge==="left"?{x:y+C+2*a,y:L}:w.edge==="right"?{x:y-2*a-x,y:L}:w.edge==="top"?{x:Math.min(Math.max(y+C/2-x/2,2*a),r-x-2*a),y:R+I+2*a}:{x:Math.min(Math.max(y+C/2-x/2,2*a),r-x-2*a),y:R-l};p.push({text:M,x:D.x,y:D.y,align:"left",colour:u,arrow:T})});const E=[];for(const w of i.flags){if(!w.show)continue;const T=(w.box.y+w.box.h/2)*f,M=T-w.text.length*l/2+a,x=w.text.map((L,D)=>{const P=w.right?(w.box.x+w.box.w+2)*f:(w.box.x-2)*f-as(L)*a;return{text:L,x:P,y:M+D*l,align:"left",colour:D%2===0&&D<w.text.length-w.text.length%2?h:u}}),y=this.clear(x,[...c,...E],r,o),R=y.map(L=>Xs(L,a)),C=Math.min(...R.map(L=>L.x)),I=Math.min(...R.map(L=>L.y));E.push({x:C,y:I,w:Math.max(...R.map(L=>L.x+L.w))-C,h:Math.max(...R.map(L=>L.y+L.h))-I}),p.push(...y)}return p}noteLabels(t,e,i,s,r,o,a){const l=xx(r,s),c=r?.spots.find(m=>m.planet===(s??-1));if(l.length===0||!c)return[];const h=e0(t.model,c,e),u=Ge(i,h.centre);if(!u)return[];const d=(u.x+1)/2*this.pass.canvas.width,f=(1-u.y)/2*o-Rn(h.radius,u.depth,Re(i))*(o/2)-(Fl.gap+Fl.size+1)*this.pass.scale,p=m=>[...m].length>Dg?`${[...m].slice(0,Dg-3).join("")}...`:m,v=l.slice(0,Wh).map(p);return l.length>Wh&&v.push(`+${l.length-Wh} more`),v.map((m,g)=>({text:m,x:d,y:f-(g+1)*a,align:"centre",colour:g===0?Kt.ink:Kt.dim}))}clear(t,e,i,s){if(t.length===0)return t;const r=this.labels.px,o=t.map(d=>Xs(d,r)),a=Math.min(...o.map(d=>d.x)),l=Math.min(...o.map(d=>d.y)),c={x:a,y:l,w:Math.max(...o.map(d=>d.x+d.w))-a,h:Math.max(...o.map(d=>d.y+d.h))-l},{dx:h,dy:u}=YI(c,e,i,s,2*r);return t.map(d=>({...d,x:d.x+h,y:d.y+u}))}droneLabels(t,e,i,s,r,o,a){const l=t.fleet.entries;if(!l.some(p=>p.label!==null||p.key===this.selectedDrone))return[];const c=t.fleet.spheres(t.model,e),h=l.flatMap((p,v)=>c[v]&&(p.label!==null||p.key===this.selectedDrone)?[v]:[]),u=h.map(p=>c[p]),d=[...t.spheres(e),...ur(t,e)],f=p=>l[h[p.i]].key===this.selectedDrone;return yb(xg(i,u,d,s,r,o,u.length),f,a).map(p=>{const v=l[h[p.i]],m=v.key===this.selectedDrone;return{text:m?v.selectedLabel:v.label,x:p.x,y:p.y,align:"centre",colour:m?Kt.accent:Kt.ink}})}crewLabels(t,e,i,s,r,o){const a=t.crew.spec;if(!a)return[];const l=Us(t.model,e),c=Bn(e)*Ui,h=[],u=(p,v,m,g)=>{const _=Ge(i,p);if(!_)return;const E=Rn(v,_.depth,Re(i))*(r/2);h.push({text:m,x:(_.x+1)/2*s,y:(1-_.y)/2*r+E+2*o,align:"centre",colour:g})},d=t.crew.riders.find(p=>p.rider.person===this.selectedPerson);if(d&&this.selectedName){const p=ou(a,l,c)[d.seat];p&&u(p.centre,p.radius,this.selectedName,Kt.accent)}const f=this.crewExtra>0?Pw(t.model,a,e,i,s,r):null;return f&&h.push({text:`+${this.crewExtra} crew`,x:f.x,y:f.y+2*o,align:"centre",colour:Kt.ink}),h}homePose(t=0){const e=this.system;return e?Q_(e.model,t,e.startExtras()):null}get crewSpec(){return this.system?.crew.spec??null}crewSeat(t){return this.system?.crew.riders.find(e=>e.rider.person===t)?.seat??null}pickCrewAt(t,e,i,s){const r=this.system,o=r?.crew.spec;if(!r||!o||r.crew.riders.length===0)return null;const a=this.pass.canvas.getBoundingClientRect(),l={x:t/a.width*2-1,y:1-e/a.height*2},c=ou(o,Us(r.model,s),Bn(s)*Ui),h=us(i),u=r.crew.riders.filter(p=>{const v=c[p.seat];return v!==void 0&&dn(v.normal,_n(h,v.centre))>0}),d=u.map(p=>({centre:c[p.seat].centre,radius:c[p.seat].radius})),f=yr(i,l,d,[...ur(r,s),...r.spheres(s),...r.smallBodies(s)],ZP);return f===null?null:u[f].rider.person}pickAt(t,e,i,s){const r=this.system;if(!r)return null;const o=this.pass.canvas.getBoundingClientRect(),a={x:t/o.width*2-1,y:1-e/o.height*2};return yr(i,a,r.spheres(s),[...ur(r,s),...$h(r,s)])}pickDroneAt(t,e,i,s){const r=this.system;if(!r||r.fleet.entries.length===0)return null;const o=this.pass.canvas.getBoundingClientRect(),a={x:t/o.width*2-1,y:1-e/o.height*2},l=r.fleet.spheres(r.model,s),c=l.flatMap((u,d)=>u?[d]:[]),h=yr(i,a,c.map(u=>l[u]),[...ur(r,s),...r.spheres(s),...r.smallBodies(s),...$h(r,s)],qP);return h===null?null:r.fleet.entries[c[h]].key}debrisPiece(t){return this.system?.debris.entries.find(e=>e.piece.id===t&&e.sweep===null)?.piece??null}pickDebrisAt(t,e,i,s){const r=this.system;if(!r||r.debris.entries.length===0)return null;const o=this.pass.canvas.getBoundingClientRect(),a={x:t/o.width*2-1,y:1-e/o.height*2};return this.debris.pickAt(r,i,a,s,[...ur(r,s),...r.spheres(s),...r.smallBodies(s),...$h(r,s)])}focusTarget(t,e){return this.system?.spheres(e)[t]??null}pixels(){return this.pass.pixels()}}const jP=.8;class QP extends JP{homePose(t=0){const e=super.homePose(t);return e&&{...e,dist:e.dist*jP}}}const tD=()=>({w:innerWidth,h:innerHeight,dpr:devicePixelRatio||1}),eD=n=>n instanceof ge?n:new ge("The demo hit an internal error.",[n instanceof Error?n.message:String(n)]);async function nD(n){const t=l=>l.then(c=>c,()=>null),[e,i,s,r,o,a]=await Promise.all([n.layout(),t(n.fog()),t(n.drones()),t(n.crew()),t(n.beacons()),t(n.cochange())]);return{layout:e,fog:i,drones:s,crew:r,beacons:o,cochange:a}}async function iD(){oS(location.search);let n=null;const t=()=>{const m=n?.pass,g=devicePixelRatio||1;if(!m||m.canvas.width!==m.width*m.scale)return WI(innerWidth,innerHeight,g);const _=m.canvas.getBoundingClientRect();return{k:m.scale,left:_.left,top:_.top,width:m.canvas.width,height:m.canvas.height}},e=new XI(t);Yo(()=>rl());const i=Vl(()=>e.paint());rl(),e.paint();const s=NI(),r=new oI;new nI,S3(It("view"));let o;try{o=n=new QP(It("view"),It("labels"))}catch(m){It("demo-title").hidden=!0,r.error("The demo could not start.",[`WebGL 2 isn't available in this browser, so the 3D view can't run (${m instanceof Error?m.message:String(m)}).`]);return}let a;try{a=DI(await PI("/qodo-2026/data/",location.origin))}catch(m){It("demo-title").hidden=!0,r.error("The demo data could not load.",[m instanceof Error?m.message:String(m)]);return}G_(W_()),o.showInfo=!1;const l=wb(o,tD);let c=null;const h=async()=>{c&&(await l.load(c),await l.renderFrame(0))};try{c=await nD(a),await l.ready,await h(),e.paint()}catch(m){const g=eD(m);It("demo-title").hidden=!0,r.error(g.title,g.detail);return}let u=Promise.resolve();const d=async()=>{await h(),e.paint()},f=()=>{u=u.then(d,d)};addEventListener("resize",f),await s,e.stop(),i(),removeEventListener("resize",f),await u.catch(()=>{}),c=null,o.showHelp=!0,o.showInfo=!0,It("stage").inert=!1;const p=new Ev(Mv());p.addToggle(It("demo-legend-toggle"));let v=devicePixelRatio||1;addEventListener("resize",()=>{(devicePixelRatio||1)!==v&&(v=devicePixelRatio||1,rl(),p.rescale())}),r.show(),kI(),await K3(o,r,a,{help:p})}iD();

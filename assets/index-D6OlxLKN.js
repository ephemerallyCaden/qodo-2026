const He={snapshot:"/api/snapshot",layout:"/api/layout",fog:"/api/fog",drones:"/api/drones",droneDetail:"/api/drone-detail",beacons:"/api/beacons",cochange:"/api/cochange",crew:"/api/crew",crewDetail:"/api/crew-detail",debris:"/api/debris",debrisDetail:"/api/debris-detail",unseen:"/api/unseen",diff:"/api/diff"},Q0="star",vo=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Au=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,eg=/^f_[0-9a-f]{12,64}$/,tg=/^d_[0-9a-f]{12,64}$/,nl=8,ng=4096,Tu=2e5,Ru=n=>typeof n=="number"&&Number.isInteger(n)&&n>=0&&n<=1e3,Cu=n=>typeof n=="string"&&eg.test(n);function lp(n){const e=[],t=a=>{e.length<=nl&&e.push(a)};if(!vo(n))return{ok:!1,errors:["the co-change view must be an object"]};n.schemaVersion!=="cochange.1"&&t('schemaVersion must be "cochange.1"'),(typeof n.head!="string"||!Au.test(n.head))&&t("head must be a full commit SHA"),typeof n.needsRescan!="boolean"&&t("needsRescan must be true or false");const i=n.dismissed;(typeof i!="number"||!Number.isInteger(i)||i<0)&&t("dismissed must be a whole number");const s=a=>{const l=n[a];return Array.isArray(l)&&l.length<=Tu?l:(t(`${a} must be an array of at most ${Tu}`),[])},r=new Set;s("files").forEach((a,l)=>{const c=`files[${l}]`;if(!vo(a)||!Cu(a.fileId)){t(`${c}.fileId must be a file id`);return}r.has(a.fileId)&&t(`${c}.fileId is listed twice`),r.add(a.fileId);const h=a.path;(typeof h!="string"||h.length===0||h.length>ng)&&t(`${c}.path must be a repo path`),a.home!=="star"&&(typeof a.home!="string"||!tg.test(a.home))&&t(`${c}.home must be a planet id or "star"`)});const o=(a,l)=>{(!Cu(a)||!r.has(a))&&t(`${l} must name a file in files`)};return s("links").forEach((a,l)=>{const c=`links[${l}]`;if(!vo(a)){t(`${c} must be an object`);return}o(a.a,`${c}.a`),o(a.b,`${c}.b`),a.a===a.b&&t(`${c} must link two files`),Ru(a.strengthMilli)||t(`${c}.strengthMilli must be 0..1000`)}),s("flags").forEach((a,l)=>{const c=`flags[${l}]`;if(!vo(a)){t(`${c} must be an object`);return}o(a.fileId,`${c}.fileId`),o(a.with,`${c}.with`),Ru(a.strengthMilli)||t(`${c}.strengthMilli must be 0..1000`),(typeof a.at!="string"||!Au.test(a.at))&&t(`${c}.at must be a full commit SHA`)}),e.length===0?{ok:!0,value:n}:(e.length>nl&&e.splice(nl,1/0,"…and more"),{ok:!1,errors:e})}function oi(n,e){const t=Math.min(n.length,e.length);for(let i=0;i<t;i++){const s=n.charCodeAt(i),r=e.charCodeAt(i);if(s!==r)return Pu(s)-Pu(r)}return n.length-e.length}function Pu(n){return n>=55296&&n<=57343?n+8192:n>=57344?n-2048:n}const Lu=24,Iu=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),_s=(n,e=0)=>typeof n=="number"&&Number.isInteger(n)&&n>=e&&n<=Number.MAX_SAFE_INTEGER,ig=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,sg=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,rg=/^s_.+/,og=/^f_[0-9a-f]{12,64}$/,xr={text:200,path:4096,files:2e4},Du=n=>typeof n=="string"&&sg.test(n)&&Number.isFinite(Date.parse(n))?Date.parse(n):null;function ag(n,e){const t=Du(n.startedAt),i=Du(n.endedAt);return t===null&&e.push("startedAt must be a UTC time"),i===null&&e.push("endedAt must be a UTC time"),t===null||i===null?null:i<t?(e.push("endedAt must not be before startedAt"),null):[t,i]}function lg(n,e,t,i){_s(n)?e!==null&&Math.abs(n-(e[1]-e[0]))>=1e3&&i.push(`${t} must match startedAt and endedAt to the second`):i.push(`${t} must be a whole number of milliseconds`)}function cg(n,e,t,i){_s(n)||i.push(`${t[0]} must be a whole number`),_s(e)?_s(n)&&(e<n||n===0!=(e===0))&&i.push(`${t[1]} must be at least ${t[0]}, and 0 exactly when it is`):i.push(`${t[1]} must be a whole number`)}function hg(n,e,t,i){if(!Array.isArray(n)||n.length!==Lu){i.push(`${t} must hold exactly ${Lu} slices`);return}if(!n.every(s=>_s(s))){i.push(`${t} must be whole numbers`);return}e!==null&&n.reduce((s,r)=>s+r,0)!==e&&i.push(`${t} must add up to every edit`)}function ug(n){if(!Iu(n))return["the session detail must be an object"];const e=[];n.ok!==!0&&e.push("ok must be true"),n.schemaVersion!=="drone-detail.1"&&e.push('schemaVersion must be "drone-detail.1"'),(typeof n.head!="string"||!ig.test(n.head))&&e.push("head must be a full commit SHA"),(typeof n.key!="string"||!rg.test(n.key)||n.key.length>xr.text)&&e.push("key must be a session key (s_…)");const t=Array.isArray(n.files)?n.files:(e.push("files must be an array"),[]);t.length>xr.files&&e.push(`files must hold at most ${xr.files} entries`);let i=0;const s=new Set;t.forEach((o,a)=>{const l=`files[${a}]`;if(!Iu(o)){e.push(`${l} must be an object`),i=null;return}(typeof o.fileId!="string"||!og.test(o.fileId))&&e.push(`${l}.fileId must be a file id (f_…)`),(typeof o.path!="string"||o.path.length===0||o.path.length>xr.path)&&e.push(`${l}.path must be a non-empty string of at most ${xr.path} characters`),_s(o.edits,1)?i!==null&&(i+=o.edits):(e.push(`${l}.edits must be a whole number of at least 1`),i=null),s.add(o.fileId)}),s.size!==t.length&&e.push("file ids must be unique (1eabd165)"),cg(n.otherFiles,n.otherEdits,["otherFiles","otherEdits"],e);const r=ag(n,e);return typeof n.needsRescan!="boolean"?e.push("needsRescan must be a boolean"):n.needsRescan?(t.length>0||!Array.isArray(n.buckets)||n.buckets.length>0||n.otherFiles!==0||n.otherEdits!==0||n.spanMs!==0)&&e.push("needsRescan means no files, counts, buckets or span"):(hg(n.buckets,i!==null&&_s(n.otherEdits)?i+n.otherEdits:null,"buckets",e),lg(n.spanMs,r,"spanMs",e)),e}function Nu(n){const e=n.lastIndexOf("/");return e<0?["",n]:[n.slice(0,e),n.slice(e+1)]}function Lh(n,e){const[t,i]=Nu(n),[s,r]=Nu(e);return oi(t,s)||oi(i,r)}const Si=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Ur=(n,e=0)=>typeof n=="number"&&Number.isInteger(n)&&n>=e&&n<=Number.MAX_SAFE_INTEGER,xc=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,dg=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,cp=/^p_[0-9a-f]{12,64}$/,fg=/^f_[0-9a-f]{12,64}$/,pg=/^d_[0-9a-f]{12,64}$/,mg=8,Fu=["captain","displayName","person","seed"];function hp(n){const e=n.slice(0,mg);return n.length>e.length&&e.push(`…and ${n.length-e.length} more`),{ok:!1,errors:e}}const up=n=>typeof n=="string",Uu=n=>n==="star"||typeof n=="string"&&pg.test(n);function dp(n){if(!Si(n))return{ok:!1,errors:["the crew view must be an object"]};const e=[];n.schemaVersion!=="crew.1"&&e.push('schemaVersion must be "crew.1"'),(typeof n.head!="string"||!xc.test(n.head))&&e.push("head must be a full commit SHA");const t=Array.isArray(n.members)?n.members:(e.push("members must be an array"),[]);t.forEach((s,r)=>{const o=`members[${r}]`;if(!Si(s)){e.push(`${o} must be an object`);return}Object.keys(s).sort(oi).join()!==Fu.join()&&e.push(`${o} must have exactly ${Fu.join(", ")}`),(typeof s.person!="string"||!cp.test(s.person))&&e.push(`${o}.person must be a person id (p_…)`),up(s.displayName)||e.push(`${o}.displayName must be a string`),(!Ur(s.seed)||s.seed>4294967295)&&e.push(`${o}.seed must be a uint32`),typeof s.captain!="boolean"&&e.push(`${o}.captain must be a boolean`)});const i=t.flatMap(s=>Si(s)&&typeof s.person=="string"?[s.person]:[]);return new Set(i).size!==i.length&&e.push("person ids must be unique"),i.some((s,r)=>r>0&&oi(i[r-1],s)>0)&&e.push("members must be in person-id order"),t.filter(s=>Si(s)&&s.captain===!0).length>1&&e.push("there is at most one captain"),n.total!==t.length&&e.push("total must be the number of members"),Ur(n.bots)||e.push("bots must be a count"),typeof n.needsRescan!="boolean"?e.push("needsRescan must be a boolean"):n.needsRescan&&(t.length>0||n.bots!==0)&&e.push("needsRescan means no members and no bots"),e.length===0?{ok:!0,value:n}:hp(e)}function gg(n){if(!Si(n))return{ok:!1,errors:["the crew detail must be an object"]};if(n.ok!==!0)return n.error==="no-such-person"&&n.head===void 0?{ok:!0,value:n}:n.error==="unknown-head"&&typeof n.head=="string"&&xc.test(n.head)?{ok:!0,value:n}:{ok:!1,errors:["a refusal must be no-such-person, or unknown-head with the current head"]};const e=[];n.schemaVersion!=="crew-detail.1"&&e.push('schemaVersion must be "crew-detail.1"'),(typeof n.head!="string"||!xc.test(n.head))&&e.push("head must be a full commit SHA"),(typeof n.person!="string"||!cp.test(n.person))&&e.push("person must be a person id (p_…)"),up(n.displayName)||e.push("displayName must be a string"),typeof n.captain!="boolean"&&e.push("captain must be a boolean");const t=n.lastActive;t!==null&&(typeof t!="string"||!dg.test(t)||!Number.isFinite(Date.parse(t)))&&e.push("lastActive must be a UTC time or null");const i=Array.isArray(n.planets)?n.planets:(e.push("planets must be an array"),[]);i.forEach((a,l)=>{(!Si(a)||!Uu(a.home)||!Ur(a.touches,1))&&e.push(`planets[${l}] must be a body (a DirId or "star") with touches ≥ 1`)});const s=i.flatMap(a=>Si(a)&&typeof a.home=="string"?[a.home]:[]);(new Set(s).size!==s.length||s.some((a,l)=>l>0&&oi(s[l-1],a)>0))&&e.push("planets must be unique and sorted by home");const r=Array.isArray(n.files)?n.files:(e.push("files must be an array"),[]);r.forEach((a,l)=>{const c=`files[${l}]`;if(!Si(a)){e.push(`${c} must be an object`);return}(typeof a.fileId!="string"||!fg.test(a.fileId))&&e.push(`${c}.fileId must be a file id`),(typeof a.path!="string"||a.path.length===0)&&e.push(`${c}.path must be a non-empty string`),Uu(a.home)||e.push(`${c}.home must be a DirId or "star"`),Ur(a.touches,1)||e.push(`${c}.touches must be at least 1`)});const o=r.flatMap(a=>Si(a)&&typeof a.path=="string"?[a.path]:[]);return o.some((a,l)=>l>0&&Lh(o[l-1],a)>=0)&&e.push("files must be unique and in folder-then-name order"),Ur(n.otherFiles)||e.push("otherFiles must be a count"),typeof n.needsRescan!="boolean"?e.push("needsRescan must be a boolean"):n.needsRescan&&(t!==null||i.length>0||r.length>0)?e.push("needsRescan means no lastActive, planets or files"):!n.needsRescan&&t===null&&e.push("lastActive is null only when needsRescan"),e.length===0?{ok:!0,value:n}:hp(e)}const Ou=[60,180],vg=n=>n>=Ou[1]?2:n>=Ou[0]?1:0,xg={unmerged:"HEAD doesn't have this work: git branch -d refuses it unless HEAD or its upstream has every commit; inspect it first",rebased:"rebased and merged: HEAD has every change (git cherry), but git branch -d refuses it; inspect it first",remoteUnmerged:"HEAD doesn't have this work and it's only on the remote: inspect it; Commet shows no delete for it",detached:"a detached worktree with commits on no branch: pruning would drop their last reference; keep them with git branch <name> <sha> first",worktreeAmbiguous:"its worktree's folder name isn't unique: find it with git worktree list",worktreeLocked:"its worktree is locked: git worktree unlock it first, if you mean to",hiddenCharacters:"the name holds invisible or direction-changing characters: no command is shown; inspect it with git branch --list"},ei=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Pr=n=>typeof n=="number"&&Number.isInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER,oa=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,_g=/^[0-9a-f]{7}$/,Mg=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,fp=/^x_[0-9a-f]{12}$/,yg=/^d_[0-9a-f]{12,64}$/,pp=new Set(["pr","branch","merged","agent"]),Sg=new Set(Object.values(xg)),ku=["ageStep","cls","home","id","lines","seed"],bg=/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u,wg=8;function mp(n){const e=n.slice(0,wg);return n.length>e.length&&e.push(`…and ${n.length-e.length} more`),{ok:!1,errors:e}}const _c=n=>n==="star"||typeof n=="string"&&yg.test(n),il=n=>typeof n=="string"&&Mg.test(n)&&Number.isFinite(Date.parse(n)),Bu=n=>n===null||typeof n=="string"&&n.length>0&&!bg.test(n);function gp(n){if(!ei(n))return{ok:!1,errors:["the debris view must be an object"]};const e=[];n.schemaVersion!=="debris.1"&&e.push('schemaVersion must be "debris.1"'),(typeof n.head!="string"||!oa.test(n.head))&&e.push("head must be a full commit SHA");const t=Array.isArray(n.pieces)?n.pieces:(e.push("pieces must be an array"),[]);t.forEach((s,r)=>{const o=`pieces[${r}]`;if(!ei(s)){e.push(`${o} must be an object`);return}Object.keys(s).sort(oi).join()!==ku.join()&&e.push(`${o} must have exactly ${ku.join(", ")}`),(typeof s.id!="string"||!fp.test(s.id))&&e.push(`${o}.id must be a debris id (x_…)`),pp.has(s.cls)?s.cls==="pr"&&n.prs==="not-read"&&e.push(`${o} is a stale PR, but PRs are not read`):e.push(`${o}.cls must be pr, branch, merged or agent`),s.home!==null&&!_c(s.home)&&e.push(`${o}.home must be a DirId, "star" or null`),s.ageStep!==0&&s.ageStep!==1&&s.ageStep!==2&&e.push(`${o}.ageStep must be 0, 1 or 2`),Pr(s.lines)||e.push(`${o}.lines must be a count`),(!Pr(s.seed)||s.seed>4294967295)&&e.push(`${o}.seed must be a uint32`)});const i=t.flatMap(s=>ei(s)&&typeof s.id=="string"?[s.id]:[]);return i.some((s,r)=>r>0&&oi(i[r-1],s)>=0)&&e.push("pieces must be unique and in id order"),n.total!==t.length&&e.push("total must be the number of pieces"),n.placed!==t.filter(s=>ei(s)&&s.home!==null).length&&e.push("placed must be the number of pieces with a home"),n.mass!==t.reduce((s,r)=>s+(ei(r)&&Pr(r.lines)?r.lines:0),0)&&e.push("mass must be the sum of lines"),Pr(n.unreadable)||e.push("unreadable must be a count"),n.prs!=="not-read"&&e.push('prs must be "not-read"'),typeof n.needsRescan!="boolean"?e.push("needsRescan must be a boolean"):n.needsRescan&&(t.length>0||n.unreadable!==0)&&e.push("needsRescan means no pieces and nothing unreadable"),e.length===0?{ok:!0,value:n}:mp(e)}function Eg(n){if(!ei(n))return{ok:!1,errors:["the debris detail must be an object"]};if(n.ok!==!0)return n.error==="no-such-item"&&n.head===void 0?{ok:!0,value:n}:n.error==="unknown-head"&&typeof n.head=="string"&&oa.test(n.head)?{ok:!0,value:n}:{ok:!1,errors:["a refusal must be no-such-item, or unknown-head with the current head"]};const e=[];n.schemaVersion!=="debris-detail.1"&&e.push('schemaVersion must be "debris-detail.1"'),(typeof n.head!="string"||!oa.test(n.head))&&e.push("head must be a full commit SHA"),(typeof n.id!="string"||!fp.test(n.id))&&e.push("id must be a debris id (x_…)"),pp.has(n.cls)||e.push("cls must be pr, branch, merged or agent"),n.name!==null&&(typeof n.name!="string"||n.name.length===0)&&e.push("name must be a non-empty string or null"),typeof n.remoteOnly!="boolean"&&e.push("remoteOnly must be a boolean");for(const a of["ageDays","aheadCount","lines","filesOutside"])Pr(n[a])||e.push(`${a} must be a count`);const t=n.lastCommit;(!ei(t)||typeof t.sha!="string"||!oa.test(t.sha)||typeof t.short!="string"||!_g.test(t.short)||!t.sha.startsWith(t.short)||typeof t.subject!="string"||!il(t.date))&&e.push("lastCommit must be a SHA, its 7-hex short form, a subject and a UTC date");const i=n.creator;(!ei(i)||typeof i.displayName!="string"||typeof i.captain!="boolean"||typeof i.agent!="boolean")&&e.push("creator must be a display name and two booleans"),(Array.isArray(n.sessions)?n.sessions:(e.push("sessions must be an array"),[])).forEach((a,l)=>{(!ei(a)||typeof a.key!="string"||a.key.length===0||a.model!==null&&typeof a.model!="string"||!il(a.startedAt)||!il(a.endedAt))&&e.push(`sessions[${l}] must be a key, a model or null, and two UTC times`)});const r=Array.isArray(n.planets)?n.planets:(e.push("planets must be an array"),[]);r.every(_c)||e.push('planets must be DirIds or "star"'),r.some((a,l)=>l>0&&oi(r[l-1],a)>=0)&&e.push("planets must be unique and in codepoint order"),n.home!==null&&!_c(n.home)?e.push('home must be a DirId, "star" or null'):n.home!==null&&!r.includes(n.home)&&e.push("home must be one of planets");const o=n.worktree;return o!==null&&(!ei(o)||typeof o.prunable!="boolean"||typeof o.locked!="boolean")&&e.push("worktree must be null or two booleans"),typeof n.rebased!="boolean"&&e.push("rebased must be a boolean"),Bu(n.cleanup)||e.push("cleanup must be one line of printable text, or null"),Bu(n.inspect)||e.push("inspect must be one line of printable text, or null"),n.warning!==null&&!Sg.has(n.warning)&&e.push("warning must be one of the contract's warnings, or null"),e.length===0?{ok:!0,value:n}:mp(e)}const Or=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),vp=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,Ag=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/,zu=/^s_.+/,Tg=8,xo=200;function Rg(n,e,t){if(!Or(n)){t.push(`${e} must be an object`);return}const i=(o,a)=>t.push(`${e}.${o} ${a}`),s=(o,a)=>{const l=n[o];l===null&&a||(typeof l!="string"||l.length===0||l.length>xo)&&i(o,`must be a non-empty string of at most ${xo} characters${a?" or null":""}`)};(typeof n.key!="string"||!zu.test(n.key)||n.key.length>xo)&&i("key","must be a session key (s_…)");const r=n.seed;(typeof r!="number"||!Number.isInteger(r)||r<0||r>4294967295)&&i("seed","must be a uint32"),s("tool",!1),n.kind!=="main"&&n.kind!=="subagent"&&i("kind","must be main or subagent"),n.parentKey!==null&&(typeof n.parentKey!="string"||!zu.test(n.parentKey))&&i("parentKey","must be a session key or null"),s("agentType",!0);for(const o of["startedAt","endedAt"])(typeof n[o]!="string"||!Ag.test(n[o])||!Number.isFinite(Date.parse(n[o])))&&i(o,"must be a UTC time");s("branch",!0),s("model",!0),typeof n.inferred!="boolean"&&i("inferred","must be a boolean"),n.home!==null&&(typeof n.home!="string"||n.home.length===0||n.home.length>xo)&&i("home",'must be a body id, "star" or null')}function xp(n){const e=n.slice(0,Tg);return n.length>e.length&&e.push(`…and ${n.length-e.length} more`),{ok:!1,errors:e}}function Cg(n){if(!Or(n))return{ok:!1,errors:["the session detail must be an object"]};if(n.ok!==!0)return n.error==="no-such-session"&&n.head===void 0?{ok:!0,value:n}:n.error==="unknown-head"&&typeof n.head=="string"&&vp.test(n.head)?{ok:!0,value:n}:{ok:!1,errors:["a refusal must be no-such-session, or unknown-head with the current head"]};const e=ug(n);return e.length===0?{ok:!0,value:n}:xp(e)}function _p(n){const e=[];if(!Or(n))return{ok:!1,errors:["the drone view must be an object"]};n.schemaVersion!=="drones.1"&&e.push('schemaVersion must be "drones.1"'),(typeof n.head!="string"||!vp.test(n.head))&&e.push("head must be a full commit SHA");const t=Array.isArray(n.sessions)?n.sessions:(e.push("sessions must be an array"),[]);t.forEach((r,o)=>Rg(r,`sessions[${o}]`,e));const i=t.flatMap(r=>Or(r)&&typeof r.key=="string"?[r.key]:[]);new Set(i).size!==i.length&&e.push("session keys must be unique");const s=t.filter(r=>Or(r)&&r.home!==null).length;return n.total!==t.length&&e.push("total must be the number of sessions"),n.placed!==s&&e.push("placed must be the number of sessions with a home"),typeof n.needsRescan!="boolean"?e.push("needsRescan must be a boolean"):n.needsRescan&&s>0&&e.push("needsRescan means no session has a home"),e.length===0?{ok:!0,value:n}:xp(e)}const Mc=120,Gu=1e3,Pg=/[\p{Cc}\p{Zl}\p{Zp}\p{Cs}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u,Lg=n=>n.trim();function Ih(n){return typeof n!="string"?"the note must be text":n.trim()===""?"the note is empty":Pg.test(n)?"the note must be one line of plain text, without control characters":n!==n.trim()?"the note must not start or end with spaces":[...n].length>Mc?`the note is longer than ${Mc} characters`:null}const Hu=1.13,Vu=.1,$u=.04,zn={halo:Hu,lump:Vu,grain:$u,reach:Hu+Vu+$u};function Mp(n,e){const t=e===1?0:1-2*n/(e-1),i=Math.sqrt(Math.max(0,1-t*t)),s=n*Math.PI*(3-Math.sqrt(5));return[Math.cos(s)*i,t,Math.sin(s)*i]}const Ct=30,Ci=48,Js=Ct*Ci,qi={surface:2,clouds:3,moons:2,lava:2,starSpin:1,starChurn:1},Ig=720,_o=Ct*Ig,Dg=0;function Ln(n){return(Math.floor(n)%Js+Js)%Js/Js}function Ei(n,e){return Ln(n)*Math.PI*2*e}function Dh(n){return(Math.floor(n)%_o+_o)%_o/_o*Math.PI*2}function Ng(n,e){return e?Dg:Math.floor(n)}function fr(n){let e=n|0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}const kr=n=>n-Math.floor(n),yc=(Math.sqrt(5)-1)/2,Wu=[.7548776662466927,.5698402909980532],Fg=1e4,Xu=["lush","ocean","ice"];function Ug(n,e){switch(n){case"lava":return"lava";case"toxic":return"toxic";case"ash":return"desert";case"healthy":return Xu[(e>>>0)%Xu.length]}}const oo=.06,Br=.07,qu={first:1.36,step:.05},Ea=n=>n/Fg;function Og(n,e,t,i){return{fileId:e,testOf:t,slot:i,orbit:n*(qu.first+qu.step*i)+oo,incl:.2+.3*kr(i*yc),yaw:kr(.5+i*Wu[1])*Math.PI*2,offset:kr(.15+i*Wu[0])}}function kg(n){const e=Ea(n.radiusMilli);return{dirId:n.dirId,path:n.path,band:n.health.band,look:Ug(n.health.band,n.biomeSeed),seed:n.biomeSeed,radius:e,orbit:Ea(n.slot.radiusMilli),phase:n.slot.phaseMilliturn/1e3,slot:n.slot.index,moons:n.moons.map(t=>Og(e,t.fileId,t.testOf,t.slot)),surface:{cells:n.surface.grid.cells,settlements:n.surface.settlements.map(t=>({fileId:t.fileId,cell:t.cell}))},counts:{loc:n.loc,moons:n.moons.length,moonOverflow:n.moonOverflow,settlements:n.surface.settlements.length,surfaceOverflow:n.surface.overflow,debtUnknownFiles:n.health.debtUnknownFiles,markersPerKlocMilli:n.health.markersPerKlocMilli,qodoOpen:n.health.qodoOpen,qodoUnknown:n.health.qodoUnknown}}}function za(n){return Math.max(n.radius*1.15,...n.moons.map(e=>e.orbit+oo))}function Bg(n){const e=n.planets.map(kg),t=Ea(n.constants.maxPlanetRadiusMilli),i=e.length?Math.min(...e.map(c=>c.orbit)):Ea(n.constants.slotSpacingMilli)+t,s=Math.max(.6,i-t),r=Math.min(t,Math.max(.3,s*.5)),o=r+(s-r)*.5,a=n.star.moonlets.map(c=>({fileId:c.fileId,slot:c.slot,orbit:o,incl:.15*(kr(c.slot*yc)-.5),offset:kr(c.slot*yc)})),l=Math.max(r,a.length?o+Br:0,...e.map(c=>c.orbit+za(c)));return{star:{radius:r,moonlets:a,moonletOverflow:n.star.moonletOverflow,testData:n.star.testData},planets:e,extent:l}}function si(n,e){const t=n.phase*Math.PI*2+Dh(e);return[Math.cos(t)*n.orbit,0,-Math.sin(t)*n.orbit]}function Ga(n,e){const t=Ei(e,qi.moons)+n.offset*Math.PI*2,i=Math.cos(t)*n.orbit,s=-Math.sin(t)*n.orbit*Math.sin(n.incl),r=Math.sin(t)*n.orbit*Math.cos(n.incl),o=Math.cos(n.yaw),a=Math.sin(n.yaw);return[i*o+r*a,s,-i*a+r*o]}function zg(n,e,t){const[i,s,r]=Mp(e,n.surface.cells),o=Ei(t,qi.surface),a=Math.cos(o),l=Math.sin(o);return[i*a-r*l,s,i*l+r*a]}function Yu(n,e){return Ga({orbit:n.orbit,incl:n.incl,yaw:0,offset:n.offset},e)}const Ku=n=>typeof n=="object"&&n!==null&&!Array.isArray(n),Zu=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/,Gg=/^f_[0-9a-f]{12,64}$/,Hg=/^d_[0-9a-f]{12,64}$/,Vg=8,$g=4096,Wg=(n,e)=>{if(e.length===0)return{ok:!0,value:n};const t=e.slice(0,Vg);return e.length>t.length&&t.push(`…and ${e.length-t.length} more`),{ok:!1,errors:t}};function Xg(n,e){if(!Ku(n)){e.push("the beacon view must be an object");return}n.schemaVersion!=="beacons.1"&&e.push('schemaVersion must be "beacons.1"'),(typeof n.head!="string"||!Zu.test(n.head))&&e.push("head must be a full commit SHA");const t=n.unplaced;(typeof t!="number"||!Number.isInteger(t)||t<0)&&e.push("unplaced must be a whole number");const i=n.beacons;if(!Array.isArray(i)||i.length>Gu){e.push(`beacons must be an array of at most ${Gu}`);return}i.forEach((s,r)=>{const o=`beacons[${r}]`;if(!Ku(s)){e.push(`${o} must be an object`);return}(typeof s.fileId!="string"||!Gg.test(s.fileId))&&e.push(`${o}.fileId must be a file id`);const a=s.path;(typeof a!="string"||a.length===0||a.length>$g)&&e.push(`${o}.path must be a repo path`),s.home!=="star"&&(typeof s.home!="string"||!Hg.test(s.home))&&e.push(`${o}.home must be a planet id or "star"`),(typeof s.at!="string"||!Zu.test(s.at))&&e.push(`${o}.at must be a full commit SHA`),Ih(s.text)!==null&&e.push(`${o}.text must be one plain line of at most 120 characters`)})}function yp(n){const e=[];return Xg(n,e),Wg(n,e)}function sl(n,e){if(!n)return{spots:[],unplaced:0};const t=new Map(e.planets.map((o,a)=>[o.dirId,a])),i=new Map;let s=n.unplaced;for(const o of n.beacons){const a=o.home==="star"?-1:t.get(o.home);if(a===void 0){s++;continue}const l=i.get(a);l?l.unshift(o.text):i.set(a,[o.text])}return{spots:[...i.keys()].sort((o,a)=>o<0?1:a<0?-1:o-a).map(o=>({planet:o,notes:i.get(o)})),unplaced:s}}function Sp(n,e,t){const i=e.planet>=0?n.planets[e.planet]:void 0;return i?{centre:si(i,t),radius:i.radius}:{centre:[0,0,0],radius:n.star.radius*zn.reach}}const qg=(n,e,t)=>`${n} ${n===1?e:t}`;function Ju(n,e){if(n===0&&e===0)return null;const t=n>0?qg(n,"beacon","beacons"):"no beacons";return e>0?`${t} (+${e} not placed)`:t}const Yg=["fogged","haze","clear"],Kg=["lava","toxic","ash","healthy"],Zg=["root-file","unmatched-test"],Jg=["content","outer"],jg=[...Yg],bp=["agent","mixed","self-committed-agent-written","teammate","unknown","lineage-unknown"],rl=8,Qg=4096,ev=n=>typeof n=="object"&&n!==null&&!Array.isArray(n);class ao{errors=[];fail(e,t){this.errors.push(`${e} ${t}`)}obj(e,t){return ev(e)?e:(this.fail(t,"must be an object"),null)}arr(e,t){return Array.isArray(e)?e:(this.fail(t,"must be an array"),[])}int(e,t,i=0,s=Number.MAX_SAFE_INTEGER){typeof e!="number"||!Number.isInteger(e)?this.fail(t,"must be an integer"):(e<i||e>s)&&this.fail(t,`must be between ${i} and ${s}`)}str(e,t,i=""){typeof e!="string"||e.length===0?this.fail(t,"must be a non-empty string"):i&&!e.startsWith(i)&&this.fail(t,`must start with "${i}"`)}oneOf(e,t,i){(typeof e!="string"||!i.includes(e))&&this.fail(t,`must be one of ${i.join(", ")}`)}nullableInt(e,t){e!==null&&this.int(e,t)}nullableStr(e,t){e!==null&&this.str(e,t)}counts(e,t){const i=["total","fogged","haze","clear"];for(const l of i)this.int(e[l],`${t}.${l}`);const[s,r,o,a]=i.map(l=>e[l]);[s,r,o,a].every(l=>typeof l=="number")&&r+o+a!==s&&this.fail(`${t}`,"fogged, haze and clear must add up to total")}result(e){if(this.errors.length===0)return{ok:!0,value:e};const t=this.errors.slice(0,rl);return this.errors.length>rl&&t.push(`…and ${this.errors.length-rl} more`),{ok:!1,errors:t}}}function wp(n,e,t){const i=n.obj(e,t);i&&(n.oneOf(i.band,`${t}.band`,Kg),n.int(i.markersPerKlocMilli,`${t}.markersPerKlocMilli`),n.int(i.debtUnknownFiles,`${t}.debtUnknownFiles`),n.nullableInt(i.qodoOpen,`${t}.qodoOpen`),typeof i.qodoUnknown!="boolean"&&n.fail(`${t}.qodoUnknown`,"must be a boolean"))}function tv(n,e,t){const i=n.obj(e,t);i&&(n.str(i.fileId,`${t}.fileId`,"f_"),n.str(i.dirId,`${t}.dirId`,"d_"),n.int(i.cell,`${t}.cell`),n.int(i.loc,`${t}.loc`),n.int(i.size,`${t}.size`,1,4),wp(n,i.health,`${t}.health`))}function nv(n,e,t){const i=n.obj(e,t);if(!i)return;n.str(i.dirId,`${t}.dirId`,"d_"),n.str(i.path,`${t}.path`),n.oneOf(i.zone,`${t}.zone`,Jg),n.int(i.bornSeq,`${t}.bornSeq`);const s=n.obj(i.slot,`${t}.slot`);s&&(n.int(s.index,`${t}.slot.index`),n.int(s.radiusMilli,`${t}.slot.radiusMilli`,1),n.int(s.phaseMilliturn,`${t}.slot.phaseMilliturn`,0,999)),n.int(i.radiusMilli,`${t}.radiusMilli`,1),n.int(i.loc,`${t}.loc`),n.int(i.biomeSeed,`${t}.biomeSeed`,-2147483648,2**32-1),wp(n,i.health,`${t}.health`);const r=n.obj(i.surface,`${t}.surface`);if(r){const o=n.obj(r.grid,`${t}.surface.grid`);o&&(o.kind!=="fibonacci"&&n.fail(`${t}.surface.grid.kind`,'must be "fibonacci"'),n.int(o.cells,`${t}.surface.grid.cells`,1,Qg)),n.arr(r.continents,`${t}.surface.continents`).forEach((a,l)=>{const c=n.obj(a,`${t}.surface.continents[${l}]`);c&&(n.str(c.dirId,`${t}.surface.continents[${l}].dirId`,"d_"),n.int(c.seedCell,`${t}.surface.continents[${l}].seedCell`))}),n.arr(r.settlements,`${t}.surface.settlements`).forEach((a,l)=>tv(n,a,`${t}.surface.settlements[${l}]`)),n.int(r.overflow,`${t}.surface.overflow`)}n.arr(i.moons,`${t}.moons`).forEach((o,a)=>{const l=n.obj(o,`${t}.moons[${a}]`);l&&(n.str(l.fileId,`${t}.moons[${a}].fileId`,"f_"),n.int(l.slot,`${t}.moons[${a}].slot`))}),n.int(i.moonOverflow,`${t}.moonOverflow`)}function Ep(n){const e=new ao,t=e.obj(n,"layout");if(!t)return e.result(n);if(t.schemaVersion!=="layout.1")return e.fail("layout.schemaVersion",`must be "layout.1" (got ${JSON.stringify(t.schemaVersion)})`),e.result(n);const i=e.obj(t.source,"layout.source");i&&(e.str(i.repoId,"layout.source.repoId"),e.str(i.head,"layout.source.head"),e.arr(i.roots,"layout.source.roots").forEach((o,a)=>e.str(o,`layout.source.roots[${a}]`)));const s=e.obj(t.constants,"layout.constants");s&&(e.int(s.slotSpacingMilli,"layout.constants.slotSpacingMilli",1),e.int(s.maxPlanetRadiusMilli,"layout.constants.maxPlanetRadiusMilli",1),e.int(s.moonCap,"layout.constants.moonCap"));const r=e.obj(t.star,"layout.star");return r&&(e.str(r.repoId,"layout.star.repoId"),e.arr(r.moonlets,"layout.star.moonlets").forEach((o,a)=>{const l=e.obj(o,`layout.star.moonlets[${a}]`);l&&(e.str(l.fileId,`layout.star.moonlets[${a}].fileId`,"f_"),e.oneOf(l.kind,`layout.star.moonlets[${a}].kind`,Zg),e.int(l.slot,`layout.star.moonlets[${a}].slot`))}),e.int(r.moonletOverflow,"layout.star.moonletOverflow"),e.int(r.testData,"layout.star.testData")),e.arr(t.planets,"layout.planets").forEach((o,a)=>nv(e,o,`layout.planets[${a}]`)),e.result(n)}function iv(n){const e=new ao,t=e.obj(n,"fog");if(!t)return e.result(n);if(t.schemaVersion!=="fog.2")return e.fail("fog.schemaVersion",`must be "fog.2" (got ${JSON.stringify(t.schemaVersion)})`),e.result(n);e.str(t.head,"fog.head"),e.nullableStr(t.baseline,"fog.baseline"),typeof t.charted!="boolean"&&e.fail("fog.charted","must be a boolean"),e.arr(t.files,"fog.files").forEach((s,r)=>{const o=`fog.files[${r}]`,a=e.obj(s,o);a&&(e.str(a.fileId,`${o}.fileId`,"f_"),e.oneOf(a.state,`${o}.state`,jg),e.arr(a.reasons,`${o}.reasons`).forEach((l,c)=>e.oneOf(l,`${o}.reasons[${c}]`,bp)),e.nullableStr(a.since,`${o}.since`))}),e.arr(t.planets,"fog.planets").forEach((s,r)=>{const o=e.obj(s,`fog.planets[${r}]`);o&&(e.str(o.dirId,`fog.planets[${r}].dirId`,"d_"),e.counts(o,`fog.planets[${r}]`))});const i=e.obj(t.star,"fog.star");return i&&e.counts(i,"fog.star"),e.result(n)}const sv=["modified","added","deleted","renamed","mode"],rv=[" ","+","-","\\"];function Ap(n,e,t){n.str(e.error,`${t}.error`),e.head!==void 0&&n.str(e.head,`${t}.head`)}function ov(n){const e=new ao,t=e.obj(n,"unseen");return t?t.ok!==!0?(Ap(e,t,"unseen"),e.result(n)):(e.str(t.at,"unseen.at"),e.nullableStr(t.home,"unseen.home"),e.arr(t.files,"unseen.files").forEach((i,s)=>{const r=`unseen.files[${s}]`,o=e.obj(i,r);o&&(e.str(o.fileId,`${r}.fileId`,"f_"),e.str(o.path,`${r}.path`),e.str(o.since,`${r}.since`),e.arr(o.reasons,`${r}.reasons`).forEach((a,l)=>e.oneOf(a,`${r}.reasons[${l}]`,bp)))}),e.result(n)):e.result(n)}function av(n){const e=new ao,t=e.obj(n,"diff");return t?t.ok!==!0?(Ap(e,t,"diff"),e.result(n)):(e.str(t.fileId,"diff.fileId","f_"),e.str(t.at,"diff.at"),e.nullableStr(t.since,"diff.since"),e.nullableStr(t.base,"diff.base"),typeof t.truncated!="boolean"&&e.fail("diff.truncated","must be a boolean"),e.int(t.shownLines,"diff.shownLines"),e.arr(t.sections,"diff.sections").forEach((i,s)=>{const r=`diff.sections[${s}]`,o=e.obj(i,r);o&&(e.oneOf(o.status,`${r}.status`,sv),e.str(o.path,`${r}.path`),e.nullableStr(o.oldPath,`${r}.oldPath`),typeof o.binary!="boolean"&&e.fail(`${r}.binary`,"must be a boolean"),e.arr(o.hunks,`${r}.hunks`).forEach((a,l)=>{const c=e.obj(a,`${r}.hunks[${l}]`);c&&(e.str(c.header,`${r}.hunks[${l}].header`,"@@"),e.arr(c.lines,`${r}.hunks[${l}].lines`).forEach((h,u)=>{(typeof h!="string"||!rv.includes(h[0]??""))&&e.fail(`${r}.hunks[${l}].lines[${u}]`,"must start with a diff mark")}))}))}),e.result(n)):e.result(n)}function lv(n,e,t){n.str(e,t),typeof e=="string"&&e.length>0&&e.split("/").some(i=>i===""||i==="."||i==="..")&&n.fail(t,"must be a repository-relative path")}function cv(n){const e=new ao,t=e.obj(n,"snapshot");if(!t)return e.result(n);if(t.schemaVersion!=="0.2")return e.fail("snapshot.schemaVersion",`must be "0.2" (got ${JSON.stringify(t.schemaVersion)})`),e.result(n);const i=e.obj(t.repo,"snapshot.repo");e.str(i?.head,"snapshot.repo.head");const s=(a,l)=>{const c=new Set,h=new Set;return e.arr(t[a],`snapshot.${a}`).flatMap((u,d)=>{const f=`snapshot.${a}[${d}]`,p=e.obj(u,f);return p?(e.str(p.id,`${f}.id`,l),lv(e,p.path,`${f}.path`),c.has(p.id)&&e.fail(`${f}.id`,"is repeated"),h.has(p.path)&&e.fail(`${f}.path`,"is repeated"),c.add(p.id),h.add(p.path),[{id:p.id,path:p.path}]):[]})},r=s("dirs","d_"),o=s("files","f_");return e.result({head:i?.head,dirs:r,files:o})}class Mt extends Error{constructor(e,t=[]){super([e,...t].join(`
`)),this.title=e,this.detail=t}title;detail}function gn(n,e,t,i){let s;try{s=JSON.parse(n)}catch{throw new Mt(`The ${e} from ${t} is not JSON.`)}const r=i(s);if(!r.ok)throw new Mt(`The ${e} from ${t} is invalid.`,r.errors);return r.value}const hv=(n,e)=>gn(n,"layout",e,Ep),uv=(n,e)=>gn(n,"fog view",e,iv),dv=(n,e)=>gn(n,"drone view",e,_p),fv=(n,e)=>gn(n,"crew view",e,dp),pv=(n,e)=>gn(n,"beacon view",e,yp),mv=(n,e)=>gn(n,"debris view",e,gp),gv=(n,e)=>gn(n,"co-change view",e,lp),vv=(n,e)=>gn(n,"file list",e,cv),Tp={world:{space:"#0d0b16",stars:["#3b3866","#9a90e0","#fff8ff"],ocean:["#141d5c","#1d3fa6","#2b6ee0","#4ea3f7","#94dcff"],land:["#123d33","#1d7350","#38a85a","#7cd65a","#d0f56c"],cap:["#3f4590","#98a3e8","#dfe5ff","#ffffff"],cloud:["#30285a","#f2d8b8","#f2d8b8","#fffaf0"],ring:["#141d5c","#f2d8b8","#4ea3f7","#94dcff"],water:["#0f1a4e","#18378f","#2560c8","#3f92ec","#86ccff"],ice:["#5a78ac","#93b6dc","#c6e0f4","#e6f4ff","#ffffff"],crevasse:["#16234e","#24407e","#3a64b0","#6a96d6"],sand:["#6a3a1e","#a8602c","#d8944a","#f0c27a","#fff0b8"],rock:["#2e1c14","#4e3020","#7a4c30","#a4744c"],crust:["#0b0a10","#0b0a10","#17151d","#262129","#382c30"],glow:["#c9361a","#ff761a","#ffc93c"],starDisc:["#c9361a","#ff761a","#ffc93c","#fff0b8","#fffaf0"],starCorona:["#c9361a","#481a18"],ash:["#1a1719","#332e30","#565052","#827b7c"],gasA:["#5a2e1c","#9c5a30","#d89a5a","#f2cc94","#fff0d0"],gasB:["#481a18","#883422","#c25e38","#e69068","#ffc6a0"],moon:["#26262c","#4a4a54","#76767f","#a4a4ac","#d2d2d6"],sludge:["#150e0e","#22140f","#341c12","#4a2614","#643218"],toxic:["#3a1c12","#642c16","#8e421c","#b85e26","#e88a34"],fungus:["#7a4a1e","#a66a2a","#cc8e3c","#e8b45c"],spore:["#2a2022","#6a5048","#8e705e","#b49680"],moonBody:["#a8602c","#d8944a","#f0c27a","#f2d8b8"],haze:{ocean:"#86ccff",ice:"#ffffff",toxic:"#e07a48"},halo:"#30285a",depth:[{tint:"#1b1f4a",strength:0},{tint:"#1b1f4a",strength:.38},{tint:"#1b1f4a",strength:.72},{tint:"#17172f",strength:.88}]},crew:{suit:["#4185d8","#5ab9e5","#c1d9f2","#ffffff"],gear:["#293268","#464b8c","#6b74b2","#909edd"],visor:["#12173d","#29174c"],glint:"#ffffff",contributors:{coral:["#3f233c","#872a38","#cc5250","#ff6866"],mint:["#14665b","#22896e","#42bc7f","#8cff9b"],lilac:["#643499","#8c51cc","#b991f2","#a5e6ff"]}},drone:{generic:{shell:["#293268","#464b8c","#6b74b2","#909edd"],trim:["#6b74b2","#909edd","#c1d9f2","#ffffff"],accent:["#36277f","#354ab2","#4185d8","#5ab9e5"],smoke:["#909edd","#c1d9f2","#ffffff"]},claude:{shell:["#3f233c","#872a38","#cc5250","#ff965f"],trim:["#3f233c","#872a38","#cc5250","#ff6866"],accent:["#3f233c","#872a38","#cc5250","#ff965f"],smoke:["#ff965f","#ffe091","#ffffff"],trimB:["#3f233c","#872a38","#cc5250","#ff965f"],trimC:["#872a38","#cc5250","#ff965f","#ffe091"]}},ship:{hull:{shell:["#464b8c","#6b74b2","#c1d9f2","#ffffff"],trim:["#3f233c","#872a38","#d83843","#ff6866"],metal:["#293268","#464b8c","#6b74b2","#909edd"],gold:["#872a38","#cc5250","#ff965f","#ffe091"],interior:["#36277f"],flame:["#d83843","#ff965f","#ffe091","#ffffff"],lights:["#66334b","#ff6866"]},cap:{shell:["#12173d","#293268","#354ab2","#4185d8"],gold:["#872a38","#cc5250","#ff965f","#ffe091"]}},debris:{metal:["#3d3d3d","#616161","#8e8c8a","#b4b2b0"],outline:{bright:"#d83843",dim:"#872a38"},light:"#ff6866"},accent:{teal:["#004538","#007c66","#00bc9c","#00ffd5"]}};function Rp(n){if(typeof n!="object"||n===null)return n;for(const e of Object.values(n))Rp(e);return Object.freeze(n)}const Mo=Tp.world.cloud,xv={mist:[Mo[1],Mo[3],Mo[3],Mo[3]]},xe=Rp({...Tp,fog:xv}),Qs={near:5,far:44},Cp=Math.log(Qs.far/Qs.near),_v=Qs.near*Math.exp(2*Cp/3);xe.world.depth.map(n=>n.strength);const Mv=8.4,ju={squeeze:1,shift:0};function yv(n,e=0){const t=(r,o)=>Number.isFinite(r)?r/o:0,i=Math.log(Math.max(1,t(n,Mv),t(e,_v))),s=Cp/3;return{squeeze:s/(s+i),shift:i/s}}const en=(n,e)=>[n[0]+e[0],n[1]+e[1],n[2]+e[2]],ln=(n,e)=>[n[0]-e[0],n[1]-e[1],n[2]-e[2]],Rt=(n,e)=>[n[0]*e,n[1]*e,n[2]*e],Qt=(n,e)=>n[0]*e[0]+n[1]*e[1]+n[2]*e[2],$i=n=>Math.hypot(n[0],n[1],n[2]),Nh=(n,e)=>[n[1]*e[2]-n[2]*e[1],n[2]*e[0]-n[0]*e[2],n[0]*e[1]-n[1]*e[0]],zr=n=>{const e=$i(n);return[n[0]/e,n[1]/e,n[2]/e]},pn=(n,e,t)=>n+(e-n)*t,lo=35,Ha=16/9,Fh=.45,rr=.05,Sv=1200,Qu=Math.PI/2-.05,pr=(n=lo)=>Math.tan(n*Math.PI/360),bt=n=>n.fovDeg??lo,Sc=n=>Math.max(-Qu,Math.min(Qu,n));function Pp(n,e){const t=$i(n);return t>1e-9?{yaw:Math.atan2(n[0],n[2]),pitch:Sc(Math.asin(n[1]/t)),dist:t}:{...e,dist:0}}const bv={target:[0,0,0],yaw:0,pitch:.4,dist:20};function Pi(n,e){const t=Math.cos(e),i=[Math.sin(n)*t,Math.sin(e),Math.cos(n)*t],s=Rt(i,-1),r=[Math.cos(n),0,-Math.sin(n)];return{fwd:s,right:r,up:Nh(r,s),back:i}}const Ji=n=>en(n.target,Rt(Pi(n.yaw,n.pitch).back,n.dist));function wv(n){const e=Pp(ln(n.position,n.target),{yaw:0,pitch:0});return{target:[...n.target],yaw:e.yaw,pitch:e.pitch,dist:e.dist>0?e.dist:1,fovDeg:n.fovDeg}}const Lp=(n,e,t=lo)=>n/(e*pr(t)),aa={yaw:.35,pitch:28*Math.PI/180},ed={x:.92,y:.85};function Va(n,e=[]){const t=[],i=(a,l)=>{for(const c of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])t.push(en(a,Rt(c,l)))},s=a=>{for(let l=0;l<24;l++){const c=l/24*Math.PI*2;t.push([Math.cos(c)*a,0,Math.sin(c)*a])}};i([0,0,0],n.star.radius),n.star.moonlets.length&&s(n.star.moonlets[0].orbit);for(const a of n.planets)i(si(a,0),za(a));t.push(...e);let r={target:[0,0,0],...aa,dist:1};if(n.planets.length===0&&e.length===0)return{...r,dist:Lp(n.star.radius,Fh)};const o=a=>{const l=u=>t.every(d=>{const f=Vt({...a,dist:u},d);return f!==null&&Math.abs(f.x)<=ed.x&&Math.abs(f.y)<=ed.y});let c=0,h=Math.max(1,n.extent)*64;for(let u=0;u<48;u++){const d=(c+h)/2;l(d)?h=d:c=d}return{...a,dist:h}};for(let a=0;a<4;a++){r=o(r);const l=t.map(d=>Vt(r,d)).filter(d=>d!==null),c=d=>(Math.min(...l.map(f=>f[d]))+Math.max(...l.map(f=>f[d])))/2,h=Pi(r.yaw,r.pitch),u=pr(bt(r))*r.dist;r={...r,target:en(r.target,en(Rt(h.right,c("x")*u*Ha),Rt(h.up,c("y")*u)))}}return o(r)}function Ev(n,e,t=[]){const i=Va(n,t),s=Dh(e),r=Math.cos(s),o=Math.sin(s),[a,l,c]=i.target;return{...i,target:[a*r+c*o,l,c*r-a*o],yaw:i.yaw+s}}function td(n,e=Va(n)){const t=Ji(e);return yv(n.extent,Math.max(0,...n.planets.map(i=>$i(ln(si(i,0),t)))))}const Ip=(n,e)=>Lp(e,Fh,bt(n));function Av(n,e,t,i){const{yaw:s,pitch:r}=Pp(i??ln(Ji(n),e),n);return{...n,target:[...e],yaw:s,pitch:r,dist:Ip(n,t)}}function Tv(n,e,t){let i=(e.yaw-n.yaw)%(Math.PI*2);return i>Math.PI&&(i-=Math.PI*2),i<-Math.PI&&(i+=Math.PI*2),{target:[pn(n.target[0],e.target[0],t),pn(n.target[1],e.target[1],t),pn(n.target[2],e.target[2],t)],yaw:n.yaw+i*t,pitch:pn(n.pitch,e.pitch,t),dist:Math.exp(pn(Math.log(n.dist),Math.log(e.dist),t)),fovDeg:pn(bt(n),bt(e),t)}}function Vt(n,e){const t=Pi(n.yaw,n.pitch),i=ln(e,Ji(n)),s=Qt(i,t.fwd);if(s<=rr)return null;const r=pr(bt(n));return{x:Qt(i,t.right)/(s*r*Ha),y:Qt(i,t.up)/(s*r),depth:s}}const Pn=(n,e,t=lo)=>n/(e*pr(t));function Dp(n,e){const t=Pi(n.yaw,n.pitch),i=pr(bt(n)),s=en(t.fwd,en(Rt(t.right,e.x*i*Ha),Rt(t.up,e.y*i)));return Rt(s,1/$i(s))}function bc(n,e,t){const i=Ji(n),s=Dp(n,e),r=ln(t.centre,i),o=Qt(r,s);if(o<=0)return 1/0;const a=Qt(r,r)/o,l=ln(en(i,Rt(s,a)),t.centre),c=$i(l);if(a<=rr||c>t.radius)return 1/0;if(!t.edge||c===0)return a;const h=Pi(n.yaw,n.pitch),u=Rt(r,-1/$i(r)),d=ln(h.up,Rt(u,Qt(h.up,u))),f=Qt(d,d)<1e-6?h.right:Rt(d,1/$i(d)),p=Nh(f,u),_=Rt(p,1/$i(p));return c<=t.edge([Qt(l,_)/c,Qt(l,f)/c])?a:1/0}function er(n,e,t,i=[],s=.04){const r=pr(bt(n)),o=Ji(n),a=Dp(n,e),l=(u,d)=>{const f=ln(u.centre,o),p=Qt(f,a);if(p<=rr)return 1/0;const _=d?Math.max(u.radius,s*p*r):u.radius,m=Qt(f,f)-p*p;return m>_*_?1/0:p-Math.sqrt(_*_-m)};let c=null,h=1/0;return t.forEach((u,d)=>{const f=l(u,!0);f<h&&(h=f,c=d)}),i.some(u=>(u.flat?bc(n,e,u):l(u,!1))<h)?null:c}const Np=n=>n.needsRescan?[]:n.pieces.flatMap(e=>e.home===null?[]:[{...e,home:e.home}]),nd=(n,e,t)=>`${n} ${n===1?e:t}`;function Rv(n,e,t=0){if(n.needsRescan)return"rescan to see debris";const i=[];e>0&&i.push(`${e} past a planet's 12 (+N)`);const s=n.total-n.placed;return s>0&&i.push(`${s} with no file at HEAD`),t>0&&i.push(`${t} on no planet of this map`),n.unreadable>0&&i.push(`${n.unreadable} unreadable`),`${n.total===0?"debris: none":`debris: ${nd(n.total,"stale branch","stale branches")}, ${nd(n.mass,"line","lines")}`}${i.length?` (${i.join(", ")})`:""}; PRs not read`}const Vn=.6,Uh=8,Cv=2,Oh=Uh*Cv,Pv=.709,cn=12,Ms={bob:2,sway:1,flame:3,flicker:48,blink:6},kh=n=>(n%cn+cn)%cn;function ol(n,e=0){let t=Math.imul(n^2654435769,2246822507)^Math.imul(e+1663821227,3266489909);return t^=t>>>15,t=Math.imul(t,739982445),t^=t>>>12,t=Math.imul(t,695872825),t^=t>>>15,(t>>>0)/4294967296}function Fp(n){const e=kh(n)/cn*Math.PI*2;return{bob:.07*Math.sin(e*Ms.bob),roll:.035*Math.sin(e*Ms.sway+.8),pitch:.02*Math.sin(e*Ms.sway+2.3)}}function Lv(n,e=0){const t=kh(n),i=t/cn*Math.PI*2,s=Math.floor(t/cn*Ms.flicker)%Ms.flicker;return{len:1+.12*Math.sin(i*Ms.flame+e)+.22*(ol(s,11+e)-.5),dx:.07*(ol(s,29+e)-.5),dz:.07*(ol(s,47+e)-.5)}}const Iv=(n,e)=>(kh(e)/cn*Ms.blink+n.phase)%1<.5,al=(n,e,t,i,s,r,o=0)=>({id:n,kind:"cone",a:e,b:t,r1:i,r2:s,slot:r,k:o}),Up=(n,e,t,i,s,r,o=0,a=.02)=>({id:n,kind:"capcone",c:e,h:t,r1:i,r2:s,round:a,slot:r,k:o}),id=(n,e,t,i,s=0)=>({id:n,kind:"sphere",c:e,r:t,slot:i,k:s}),Dv=(n,e,t,i,s=0)=>({id:n,kind:"ellipsoid",c:e,r:t,slot:i,k:s}),Nv=(n,e,t)=>[n*Math.sin(e),t,n*Math.cos(e)];function Op(n){const e=Math.max(0,Math.min(n,Oh));return{n,drawn:e,decks:e>Uh?2:1,extra:Math.max(0,n-e)}}const sd={parts:[Up("crown",[0,.995,-.01],.07,.17,.215,"gold",0,.025),Dv("peak",[0,.94,.17],[.17,.03,.11],"shell",.015)],bands:[{part:"crown",y0:.9,y1:.955,slot:"shell"}],windows:[],lights:[],flames:[],seats:[],rims:[],plan:Op(0),tilt:-.12},Fv=.08,Uv=(n,e)=>[Math.sin(n)*Math.cos(e),Math.sin(e),Math.cos(n)*Math.cos(e)],ll=(n,e,t)=>[n[0]+t*e[0],n[1]+t*e[1],n[2]+t*e[2]];function Ov(n,e,t,i,s,r,o,a,l,c){const h=Math.asin(Math.max(-.95,Math.min(.95,(s-e[1])/t))),u=Uv(i,h),d=Math.asin(r/t),f=Math.asin(Math.min(.98,(r+.8*o)/t)),p={c:e,n:u,angle:d,frame:f-d+o/t,frameSlot:a,hosts:["body"]},_=ll(e,u,t*Math.cos(f)),m=t*Math.sin(f),g={id:n,kind:"ring",c:_,n:u,R:m,r:o,slot:a,k:.025},M=ll(ll(e,u,t),[Math.sin(i),0,Math.cos(i)],-.31),T={p:[M[0],M[1]-l-Pv,M[2]],yaw:i,captain:c};return{window:p,rim:g,seat:T,circle:{c:_,n:u,R:m+o}}}const jn={rw:.24,tube:.05,pitch:.66,above:.42,low:.17,col:.54},kv=n=>Math.ceil((Uh*n-1)/3),Bv={1:[0],2:[-.54,jn.col],3:[-.54,0,jn.col]},zv={stretch:n=>kv(n)*jn.pitch-jn.above+Fv,port:(n,e,t)=>{const i={rw:jn.rw,tube:jn.tube,slot:"metal"};if(n===0)return{...i,y:t.top+jn.above,yaw:0,low:jn.low};const s=Math.floor((n-1)/3),r=1+3*s,o=Math.min(3,e.drawn-r);return{...i,y:t.top+jn.above-(s+1)*jn.pitch,yaw:Bv[o][n-r],low:0}},bands:n=>[{part:"body",y0:n.cy-.3,y1:n.top+.12,slot:"trim"}]},Gv={R:1.28,cy:1.45,stance:1.22};function kp(n,e=zv){const t=Op(n),{R:i,cy:s,stance:r}=Gv,o=s+e.stretch(t.decks),a={R:i,cy:s,top:o},l=[Up("nozzle",[0,s-i+.05,0],.24,.5,.36,"metal",0,.06),al("body",[0,s,0],[0,o,0],i,i,"shell",0),{id:"fins",kind:"fin",n:4,yaw0:Math.PI/4,pts:[[.85,s-.15],[.6,s-.95],[1.75*r,s-1.62],[1.65*r,s-1]],t:.11,round:.06,slot:"trim",k:.03},al("nose",[0,o+.85,0],[0,o+1.2,0],.82,.5,"shell",.2),al("mast",[0,o+1.5,0],[0,o+1.72,0],.075,.055,"metal",.03)],c=[{c:[0,o+1.8,0],r:.15,phase:0}];l.push(id("beacon",c[0].c,c[0].r,"trim",.02));for(let p=0;p<4;p++)l.push(id(`foot${p}`,Nv(1.72*r,Math.PI/4+p*Math.PI/2,s-1.58),.15,"metal",.04));const h=[{part:"*",y0:o+1.02,y1:o+1.62,slot:"trim"},...e.bands(a)],u=[],d=[],f=[];for(let p=0;p<t.drawn;p++){const _=e.port(p,t,a),m=Ov(`port${p}`,[0,Math.min(Math.max(_.y,s),o),0],i,_.yaw,_.y,_.rw,_.tube,_.slot,_.low,p===0);l.push(m.rim),u.push(m.window),d.push(m.seat),f.push(m.circle)}return{parts:l,bands:h,windows:u,lights:c,flames:[{a:[0,s-i-.2,0],r:.4,len:.52}],seats:d,plan:t,rims:f}}const Hv=16;function Bp(n,e,t=Hv){const i=n.needsRescan?[]:n.sessions.filter(o=>o.home!==null&&e(o.home)),r=[...i].sort((o,a)=>Date.parse(a.endedAt)-Date.parse(o.endedAt)||oi(o.key,a.key)).slice(0,Math.max(0,t));return{shown:r,hidden:i.length-r.length,unplaced:n.sessions.length-i.length,total:n.sessions.length,needsRescan:n.needsRescan,cap:t}}const yo=(n,e,t)=>`${n} ${n===1?e:t}`;function Vv(n){return n.needsRescan?`rescan to place drones (${yo(n.total,"session","sessions")} not placed)`:`${yo(n.shown.length,"drone","drones")} shown, ${yo(n.hidden,"placed session","placed sessions")} hidden by the cap of ${n.cap}, ${yo(n.unplaced,"session","sessions")} could not be placed`}function kn(n,e=60){const t=n.replace(/[\p{Cc}\p{Cf}]/gu," ").trim();return t.length>e?`${t.slice(0,e-1)}…`:t}function $v(n){const e=kn(n.tool,24),t=[];return n.tool!=="claude-code"&&t.push(e),n.inferred&&t.push("inferred"),{label:t.length>0?t.join(" "):null,selectedLabel:[e,...n.inferred?["inferred"]:[]].join(" ")}}const zp=n=>({key:n.key,seed:n.seed,tool:n.tool,home:n.home,...$v(n)});function Wv(n,e,t){const i=n.filter(e).slice(0,Math.max(0,t));for(const s of n)i.length<t&&!e(s)&&i.push(s);return n.filter(s=>i.includes(s))}const $n=n=>n.replace("T"," ").replace(/\.\d+Z$|Z$/,"")+" UTC";function Xv(n,e){const t=[["tool",kn(n.tool)],["kind",n.kind==="subagent"?`subagent (${kn(n.agentType??"unknown type")})`:"main"],["started",$n(n.startedAt)],["ended",$n(n.endedAt)],["branch",n.branch===null?"unknown":kn(n.branch)],["model",n.model===null?"unknown":kn(n.model)]];return n.inferred&&t.push(["source","inferred"]),t.push(["home",kn(e,120)]),t}function Gp(n){const e=n.needsRescan?[]:n.members,t={total:n.total,bots:n.bots,needsRescan:n.needsRescan};if(e.length===0)return{seats:[],extra:0,...t};const i=e.find(o=>o.captain)??null,s=e.filter(o=>!o.captain),r=s.slice(0,Oh-1);return{seats:[i,...r],extra:s.length-r.length,...t}}const Hp=n=>n?{person:n.person,seed:n.seed,captain:n.captain}:null,rd=(n,e,t)=>`${n} ${n===1?e:t}`;function qv(n){if(n.needsRescan)return"rescan to see your crew";if(n.total===0)return`crew: nobody in the scan window${n.bots>0?`, ${rd(n.bots,"bot or agent author","bot or agent authors")} left out`:""}`;const t=[`crew: ${n.seats.filter(i=>i!==null).length} aboard`];return n.extra>0&&t.push(`${n.extra} more not seated (shown as +${n.extra})`),n.seats[0]||t.push("captain's seat empty (none of your commits are in the scan window)"),n.bots>0&&t.push(`${rd(n.bots,"bot or agent author","bot or agent authors")} left out`),t.join(", ")}const Yr=(n,e=60)=>kn(n.displayName,e)||"unnamed",ri={min:120,max:480,default:180},Vp=n=>n!==void 0&&Number.isFinite(n)?Math.min(ri.max,Math.max(ri.min,Math.round(n))):ri.default,Aa=n=>Math.floor(n*16/9),Yv=(n,e,t,i)=>Math.max(1,Math.floor(Math.min(t/n,i/e)));function Kv(n,e){let t=null,i=null,s=null;return{ready:document.fonts.ready.then(()=>{}),async load(r){const o=Ep(r.layout);if(!o.ok)throw new Error(`invalid layout: ${o.errors.join("; ")}`);const a=r.camera?.fovDeg;if(a!==void 0&&!(a>0&&a<180))throw new Error(`invalid camera.fovDeg ${a}: must be between 0 and 180`);let l=[];if(r.drones){const p=_p(r.drones);if(!p.ok)throw new Error(`invalid drones: ${p.errors.join("; ")}`);if(p.value.head!==o.value.source.head)throw new Error(`drones are of ${p.value.head.slice(0,7)} but the layout of ${o.value.source.head.slice(0,7)} (different scans)`);const _=new Set(o.value.planets.map(m=>m.dirId));l=Bp(p.value,m=>m==="star"||_.has(m)).shown}const c=o.value.source.head;if(r.beacons){const p=yp(r.beacons);if(!p.ok)throw new Error(`invalid beacons: ${p.errors.join("; ")}`);if(p.value.head!==c)throw new Error(`beacons are of ${p.value.head.slice(0,7)} but the layout of ${c.slice(0,7)} (different scans)`)}if(r.cochange){const p=lp(r.cochange);if(!p.ok)throw new Error(`invalid cochange: ${p.errors.join("; ")}`);if(p.value.head!==c)throw new Error(`cochange is of ${p.value.head.slice(0,7)} but the layout of ${c.slice(0,7)} (different scans)`)}let h=null;if(r.crew){const p=dp(r.crew);if(!p.ok)throw new Error(`invalid crew: ${p.errors.join("; ")}`);if(p.value.head!==c)throw new Error(`crew is of ${p.value.head.slice(0,7)} but the layout of ${c.slice(0,7)} (different scans)`);h=Gp(p.value)}let u=[];if(r.debris){const p=gp(r.debris);if(!p.ok)throw new Error(`invalid debris: ${p.errors.join("; ")}`);if(p.value.head!==c)throw new Error(`debris is of ${p.value.head.slice(0,7)} but the layout of ${c.slice(0,7)} (different scans)`);u=Np(p.value)}const d=r.focus?o.value.planets.findIndex(p=>p.dirId===r.focus.dirId):-1;if(r.focus&&d<0)throw new Error("invalid focus: dirId is not a planet of the layout");await n.load(o.value,r.fog??null,{animate:!1}),await n.setDrones(l.map(zp),c),await n.setCrew(h?h.seats.map(Hp):[],h?.extra??0,c),n.setDebris(u,c,{animate:!1}),n.setBeacons(r.beacons??null,c),n.setCoChange(r.cochange??null,c),n.reducedMotion=r.reducedMotion??!1,s=r.focus?d:null,n.focusFile=r.focus?.fileId??null,n.focusSince=0;const f=e();n.showHelp=!1,n.depthFade=r.depthFade??!0,n.resize(Vp(r.pixelHeight),f.w,f.h,f.dpr),i=r.camera?wv(r.camera):n.homePose(0),t=r},async renderFrame(r){if(!t||!i)throw new Error("renderFrame before load");return n.draw(Ng(r,t.reducedMotion??!1),i,s)},lowResPixels(){if(!t)throw new Error("lowResPixels before load");return n.pixels()}}}const od=n=>n.slice(0,7),Zv=n=>n instanceof Mt?n.title:"something went wrong";class Jv{constructor(e){this.host=e}host;gen=0;async refresh(e){if(e===null)return;const t=++this.gen;let i;try{i=await this.host.client.beacons()}catch(s){t===this.gen&&this.host.announce(`beacons unavailable: ${Zv(s)}`);return}t===this.gen&&this.show(i,e)}ticket(){return this.gen}apply(e,t,i){i!==this.gen||t===null||this.show(e,t)&&this.gen++}show(e,t){return e.head!==t||!this.host.view.setBeacons(e,t)?(this.host.announce(`beacons not applied: they are of ${od(e.head)} but the layout of ${od(t)} (different scans); waiting for the next update`),!1):(this.host.changed(),!0)}}const ad=n=>n.slice(0,7),jv=n=>n instanceof Mt?n.title:"something went wrong";class Qv{constructor(e){this.host=e}host;gen=0;told=null;async refresh(e){if(e===null)return;const t=++this.gen;let i;try{i=await this.host.client.cochange()}catch(s){t===this.gen&&this.host.announce(`co-change unavailable: ${jv(s)}`);return}if(t===this.gen){if(i.head!==e||!this.host.view.setCoChange(i,e)){this.host.announce(`co-change not applied: it is of ${ad(i.head)} but the layout of ${ad(e)} (different scans); waiting for the next update`);return}i.needsRescan&&this.told!==e&&(this.told=e,this.host.announce("co-change links need a rescan: run `commet scan`")),this.host.changed()}}}const $p=700,So=.005,ld=.0015,ex=.6,tx=.5,nx=1.35,cd=n=>n*nx,ix=n=>{const e=Math.min(1,Math.max(0,n));return e*e*(3-2*e)};class sx{current;target=null;glide=null;constructor(e){this.current=e}pose(){return this.current}focused(){return this.target!==null}moving(){return this.glide!==null}settle(){this.finishGlide()}reset(e){this.current=e,this.target=null,this.glide=null}focus(e,t,i){if(this.target=e,!e){this.glide=null;return}const s=Av(this.current,e.centre,e.radius,i);if(t){this.glide=null,this.current=s;return}this.glide={from:this.current,to:s,ms:0}}track(e){if(!this.target)return!1;const t=ln(e.centre,this.target.centre),i=e.radius!==this.target.radius;this.target={centre:e.centre,radius:e.radius};const s=this.glide?this.glide.to:this.current,r=i?this.glide?Ip(s,e.radius):Math.max(cd(e.radius),s.dist):s.dist;if(t[0]===0&&t[1]===0&&t[2]===0&&r===s.dist)return!1;const o={...s,target:en(s.target,t),dist:r};return this.glide?this.glide.to=o:this.current=o,!0}step(e,t){const i=e.keys??new Set,s=e.drag??[0,0],r=e.wheel??0,o=i.size>0||s[0]!==0||s[1]!==0||r!==0;if(this.glide)if(o)this.finishGlide();else{this.glide.ms+=t;const l=this.glide.ms/$p;return this.current=Tv(this.glide.from,this.glide.to,ix(l)),l>=1&&this.finishGlide(),!0}if(!o)return!1;i.size>0&&this.target&&(this.target=null);let a=this.current;if(this.target)a={...a,yaw:a.yaw-s[0]*So,pitch:Sc(a.pitch+s[1]*So)},a={...a,dist:Math.max(cd(this.target.radius),a.dist*Math.exp(r*ld))};else{if(s[0]!==0||s[1]!==0){const d=Ji(a),f=a.yaw-s[0]*So,p=Sc(a.pitch+s[1]*So);a={yaw:f,pitch:p,dist:a.dist,target:en(d,Rt(Pi(f,p).fwd,a.dist))}}const l=Pi(a.yaw,a.pitch),c=Math.max(tx,a.dist*ex)*(t/1e3);let h=Rt(l.fwd,-r*ld*a.dist);const u=(d,f,p)=>{i.has(d)&&(h=en(h,Rt(f,p)))};u("forward",l.fwd,c),u("back",l.fwd,-c),u("right",l.right,c),u("left",l.right,-c),u("up",[0,1,0],c),u("down",[0,1,0],-c),a={...a,target:en(a.target,h)}}return this.current=a,!0}finishGlide(){this.glide&&(this.current=this.glide.to),this.glide=null}}const rx=["pr","branch","merged","agent"],$a={pr:"stale PR",branch:"abandoned branch",merged:"merged, not deleted",agent:"orphaned agent branch"},ox=2,Wp=1/(Fh*(ri.default/2)),Ss=n=>n.shape!=="light",ax=(n,e,t)=>n+(e-n)*t,lx=n=>Math.min(1,Math.max(0,Math.log10(Math.max(1,n))/4));function Xp(n){if(n.shape==="box")return[n.size[0]/2,n.size[1]/2,n.size[2]/2];const e=Math.max(n.r,n.r2??n.r);return n.axis==="y"?[e,n.len/2,e]:[n.len/2,e,e]}function Wa(n){const e=[1/0,1/0,1/0],t=[-1/0,-1/0,-1/0];for(const i of n.filter(Ss)){const s=Xp(i);for(let r=0;r<3;r++)e[r]=Math.min(e[r],i.pos[r]-s[r]),t[r]=Math.max(t[r],i.pos[r]+s[r])}return{lo:e,hi:t,size:[t[0]-e[0],t[1]-e[1],t[2]-e[2]]}}function cx(n){const{lo:e,hi:t}=Wa(n),i=[0,1,2].map(s=>(e[s]+t[s])/2);return n.map(s=>({...s,pos:[s.pos[0]-i[0],s.pos[1]-i[1],s.pos[2]-i[2]]}))}const bo={line:2,cell:2};function hx(n,e){const t=a=>{const l=a*e/Wp;return[Math.max(0,Math.floor((l-bo.line)/(bo.cell+bo.line))),bo.line/l]},[i,s]=t(n.size[0]),[r,o]=t(n.size[1]);return[i,r,s,o]}const wc=[.22,.36],ux={pr:[{shape:"box",size:[.36,.44,.34],pos:[0,0,0],frag:0},{shape:"box",size:[.6,.3,.05],pos:[-.46,0,0],frag:1,panel:!0},{shape:"box",size:[.6,.3,.05],pos:[.46,0,0],frag:2,panel:!0},{shape:"cyl",axis:"y",r:.07,r2:.26,len:.12,pos:[0,.26,0],frag:0},{shape:"light",pos:[-.77,.13,.03],frag:1},{shape:"light",pos:[.77,.13,.03],frag:2}],branch:[{shape:"box",size:[.14,.3,.3],pos:[-.74,0,0],frag:0},{shape:"box",size:[.84,.23,.23],pos:[-.27,0,0],frag:0},{shape:"box",size:[.1,.31,.31],pos:[.15,0,0],frag:0},{shape:"box",size:[.56,.23,.23],pos:[.45,0,0],frag:1},{shape:"light",pos:[-.83,0,0],frag:0},{shape:"light",pos:[.75,.05,0],frag:1}],merged:[{shape:"cyl",r:.21,len:.46,pos:[-.04,0,0],frag:0},{shape:"cyl",r:.11,r2:.25,len:.2,pos:[.29,0,0],frag:1},{shape:"cyl",r:.08,r2:.18,len:.12,pos:[-.33,0,0],frag:2},{shape:"light",pos:[-.41,0,0],frag:2},{shape:"light",pos:[.4,.22,0],frag:1}],agent:[{shape:"box",size:[1.36,.24,.12],pos:[-.02,0,0],frag:0},{shape:"box",size:[.18,.34,.26],pos:[-.75,0,0],frag:0},{shape:"box",size:[.4,.42,.06],pos:[-.44,.33,0],frag:0,panel:!0},{shape:"box",size:[.4,.42,.06],pos:[.44,.33,0],frag:1,panel:!0},{shape:"box",size:[.4,.42,.06],pos:[-.44,-.33,0],frag:2,panel:!0},{shape:"box",size:[.4,.42,.06],pos:[.44,-.33,0],frag:3,panel:!0},{shape:"light",pos:[-.86,.12,0],frag:0},{shape:"light",pos:[.66,-.56,.03],frag:3}]};function qp(n,e){const t=ax(wc[0],wc[1],lx(e));return{parts:cx(ux[n]).map(s=>s.shape==="box"&&s.panel?{...s,grid:hx(s,t)}:s),scale:t,cell:Math.max(.34,ox*1.1*Wp/t),spread:1}}const Yp=n=>[...new Set(n.map(e=>e.frag))].sort((e,t)=>e-t);function Kp(n,e){const{lo:t,hi:i}=Wa(n.filter(s=>s.frag===e&&Ss(s)));return[(t[0]+i[0])/2,(t[1]+i[1])/2,(t[2]+i[2])/2]}function dx(n,e){return Math.hypot(...Wa(n.filter(t=>t.frag===e&&Ss(t))).size)/2}const fx=n=>{const e=Xp(n);return Math.hypot(Math.abs(n.pos[0])+e[0],Math.abs(n.pos[1])+e[1],Math.abs(n.pos[2])+e[2])};function Ec(n,e=0){const t=n.filter(Ss);return e<=0?Math.max(...t.map(fx)):Math.max(...Yp(t).map(i=>Math.hypot(...Kp(t,i))+e+dx(t,i)))}const Zp=.54,px=Math.max(...rx.map(n=>Ec(qp(n,1).parts,Zp)))*wc[1],mx=n=>n.shape==="box"?n.size[0]*n.size[1]*n.size[2]:Math.PI*Math.max(n.r,n.r2??n.r)**2*n.len;function gx(n){const e=new Map;for(const t of n.filter(Ss))e.set(t.frag,(e.get(t.frag)??0)+mx(t));return[...e.entries()].sort((t,i)=>i[1]-t[1]||t[0]-i[0])[0][0]}const la={gap:.08,ecc:.05,band:.2},Bh=(n,e,t)=>n==="star"?Math.max(e,t*zn.reach):e;function zh(n,e){const t=n+la.gap*e;return{inner:t,outer:t+(2*la.ecc+la.band+2*px)*e}}const lt=Math.fround,vx=lt(1/289),ca=n=>lt(n-lt(Math.floor(lt(n*vx))*289)),cl=n=>ca(lt(lt(lt(n*34)+1)*n)),ns=[lt(2/7),lt(lt(.5/7)-1),lt(1/7)];function Gh(n,e,t){const i=(n+e+t)/3;let s=Math.floor(n+i),r=Math.floor(e+i),o=Math.floor(t+i);const a=(s+r+o)/6,l=[n-s+a,e-r+a,t-o+a],c=[l[0]>=l[1]?1:0,l[1]>=l[2]?1:0,l[2]>=l[0]?1:0],h=[1-c[0],1-c[1],1-c[2]],u=[h[2],h[0],h[1]],d=[Math.min(c[0],u[0]),Math.min(c[1],u[1]),Math.min(c[2],u[2])],f=[Math.max(c[0],u[0]),Math.max(c[1],u[1]),Math.max(c[2],u[2])],p=[[0,0,0],d,f,[1,1,1]],_=[0,1/6,1/3,.5];s=ca(s),r=ca(r),o=ca(o);let m=0;for(let g=0;g<4;g++){const M=p[g],T=_[g],y=[l[0]-M[0]+T,l[1]-M[1]+T,l[2]-M[2]+T],A=cl(cl(cl(o+M[2])+r+M[1])+s+M[0]),S=lt(A-lt(49*Math.floor(lt(lt(A*ns[2])*ns[2])))),v=Math.floor(lt(S*ns[2])),x=Math.floor(lt(S-lt(7*v)));let C=v*ns[0]+ns[1],R=x*ns[0]+ns[1];const L=1-Math.abs(C)-Math.abs(R);L<=0&&(C-=Math.floor(C)*2+1,R-=Math.floor(R)*2+1);const D=1.79284291400159-.85373472095314*(C*C+R*R+L*L);let E=Math.max(.6-(y[0]*y[0]+y[1]*y[1]+y[2]*y[2]),0);E*=E,m+=E*E*D*(C*y[0]+R*y[1]+L*y[2])}return 42*m}function hd(n,e,t){let i=0,s=.5;for(let r=0;r<4;r++)i+=s*Gh(n,e,t),n=n*2.03+11.7,e=e*2.03+11.7,t=t*2.03+11.7,s*=.5;return i/.9375*.5+.5}const Sn=n=>n>>>0;function xx(n,e,t){return n=Sn(Math.imul(n,1664525)+1013904223),e=Sn(Math.imul(e,1664525)+1013904223),t=Sn(Math.imul(t,1664525)+1013904223),n=Sn(n+Math.imul(e,t)),e=Sn(e+Math.imul(t,n)),t=Sn(t+Math.imul(n,e)),n=Sn(n^n>>>16),e=Sn(e^e>>>16),t=Sn(t^t>>>16),n=Sn(n+Math.imul(e,t)),e=Sn(e+Math.imul(t,n)),t=Sn(t+Math.imul(n,e)),[n,e,t]}const hl=lt(1/4294967296),Ta=(n,e,t)=>{const i=xx(n+4096,e+4096,t+4096);return[lt(lt(i[0])*hl),lt(lt(i[1])*hl),lt(lt(i[2])*hl)]};function Jp(n,e,t){const i=Math.floor(n),s=Math.floor(e),r=Math.floor(t),o=n-i,a=e-s,l=t-r;let c=9,h=[0,0,0],u=[0,0,0];for(let d=-1;d<=1;d++)for(let f=-1;f<=1;f++)for(let p=-1;p<=1;p++){const _=Ta(i+p,s+f,r+d),m=[p+_[0]-o,f+_[1]-a,d+_[2]-l],g=m[0]*m[0]+m[1]*m[1]+m[2]*m[2];g<c&&(c=g,h=m,u=[p,f,d])}return{r1:h,c1:u}}function _x(n,e,t){const{c1:i}=Jp(n,e,t);return[Math.floor(n)+i[0],Math.floor(e)+i[1],Math.floor(t)+i[2]]}function Mx(n,e,t){const i=Math.floor(n),s=Math.floor(e),r=Math.floor(t),o=n-i,a=e-s,l=t-r,{r1:c,c1:h}=Jp(n,e,t);let u=9,d=h;for(let f=-2;f<=2;f++)for(let p=-2;p<=2;p++)for(let _=-2;_<=2;_++){const m=[h[0]+_,h[1]+p,h[2]+f],g=Ta(i+m[0],s+m[1],r+m[2]),M=[m[0]+g[0]-o-c[0],m[1]+g[1]-a-c[1],m[2]+g[2]-l-c[2]],T=Math.hypot(M[0],M[1],M[2]);if(T*T>1e-5){const y=((c[0]+M[0]/2)*M[0]+(c[1]+M[1]/2)*M[1]+(c[2]+M[2]/2)*M[2])/T;y<u&&(u=y,d=m)}}return{edge:u,own:[i+h[0],s+h[1],r+h[2]],across:[i+d[0],s+d[1],r+d[2]]}}function yx(n,e,t){const i=Ta(n[0],n[1],n[2]);return Gh(lt(n[0]+i[0])*t+e[2],lt(n[1]+i[1])*t+e[0],lt(n[2]+i[2])*t+e[1])+(Ta(n[0]+31,n[1]+31,n[2]+31)[0]-.5)*.5}const Sx=(n,e,t)=>Gh(n[0]*e*.35+t[1],n[1]*e*.35+t[2],n[2]*e*.35+t[0])*.5+.5;function bx(n,e,t){const i=Math.min(1,Math.max(0,(n-e-t)/.25));return i*i*(3-2*i)}function Hi(n){const e=(s,r,o)=>{let a=Math.imul(s,374761393)^Math.imul(r,668265263)^Math.imul(o,1440662683)^Math.imul(n,2246822519);return a=Math.imul(a^a>>>13,1274126177),((a^a>>>16)>>>0)/4294967296},t=s=>s*s*s*(s*(s*6-15)+10),i=(s,r,o)=>{const a=Math.floor(s),l=Math.floor(r),c=Math.floor(o),h=t(s-a),u=t(r-l),d=t(o-c);return pn(pn(pn(e(a,l,c),e(a+1,l,c),h),pn(e(a,l+1,c),e(a+1,l+1,c),h),u),pn(pn(e(a,l,c+1),e(a+1,l,c+1),h),pn(e(a,l+1,c+1),e(a+1,l+1,c+1),h),u),d)};return(s,r,o)=>{let a=0,l=.5,c=1;for(let h=0;h<4;h++)a+=l*i(s*c+31.7*h,r*c,o*c),c*=2.03,l*=.5;return a/.9375}}function ha(n){const e=[-n[2],0,n[0]],t=zr(e[0]*e[0]+e[2]*e[2]<1e-10?[1,0,0]:e);return{east:t,north:zr(Nh(t,n))}}const ud=new Map;function bs(n){let e=ud.get(n);if(!e){e=new Float64Array(3*n);for(let t=0;t<n;t++)e.set(Mp(t,n),3*t);ud.set(n,e)}return e}const gs=(n,e,t)=>n[3*e]*n[3*t]+n[3*e+1]*n[3*t+1]+n[3*e+2]*n[3*t+2],dd=new Map;function Ac(n){let e=dd.get(n);if(e)return e;const t=bs(n),i=Array.from({length:n},()=>new Set),s=r=>{for(let o=Math.ceil(Math.sqrt(4*Math.PI*n));;o*=2){const a=Math.max(0,r-o),l=Math.min(n-1,r+o),c=Array.from({length:l-a+1},(u,d)=>a+d).filter(u=>u!==r).sort((u,d)=>gs(t,r,d)-gs(t,r,u)||u-d).slice(0,6),h=c.length===6?Math.acos(Math.min(1,gs(t,r,c[5]))):1/0;if(a===0&&l===n-1||h<2*o/(n-1)-1e-9)return c}};for(let r=0;r<n;r++)for(const o of s(r))i[r].add(o),i[o].add(r);return e=i.map(r=>[...r].sort((o,a)=>o-a)),dd.set(n,e),e}const fd=new Map;function jp(n){let e=fd.get(n);if(e!==void 0)return e;const t=bs(n),i=2e4;e=0;for(let s=0;s<i;s++){const r=1-2*(s+.5)/i,o=Math.sqrt(1-r*r),a=s*2.399963229728653,l=Math.cos(a)*o,c=Math.sin(a)*o;let h=-2;for(let u=0;u<n;u++)h=Math.max(h,l*t[3*u]+r*t[3*u+1]+c*t[3*u+2]);e=Math.max(e,Math.acos(Math.min(1,h)))}return fd.set(n,e),e}const wx=1.7,Ex=n=>n<=1?0:Math.ceil(wx*jp(n)*(n-1)/2)+1;function Ax(n,e){const t=bs(e),i=n.length,s=new Int32Array(e).fill(-1),r=[];n.forEach((u,d)=>{Number.isInteger(u)&&u>=0&&u<e&&s[u]===-1&&(s[u]=d,r.push(d))});const o=new Int32Array(i),a=Array.from({length:i},()=>[]);for(const u of r)o[u]=1,a[u].push(n[u]);if(r.length>0){const u=Ac(e),d=[...r].sort((p,_)=>n[p]-n[_]),f=new Int32Array(i);d.forEach((p,_)=>{f[p]=Math.floor(e/r.length)+(_<e%r.length?1:0)});for(let p=!0;p;){p=!1;for(const _ of d){if(o[_]>=f[_])continue;let m=-1,g=-1/0;for(const M of a[_])for(const T of u[M]){if(s[T]!==-1)continue;const y=gs(t,T,n[_]);(y>g||y===g&&T<m)&&(m=T,g=y)}m<0||(s[m]=_,o[_]++,a[_].push(m),p=!0)}}for(let p=!0,_=!0;p&&_;){p=!1,_=!1;for(let m=0;m<e;m++){if(s[m]!==-1)continue;let g=-1;for(const M of u[m]){const T=s[M];T!==-1&&(g<0||o[T]<o[g]||o[T]===o[g]&&T<g)&&(g=T)}if(g<0){p=!0;continue}s[m]=g,o[g]++,a[g].push(m),_=!0}}for(let p=0;p<e;p++){if(s[p]!==-1)continue;let _=r[0];for(const m of r)gs(t,p,n[m])>gs(t,p,n[_])&&(_=m);s[p]=_,o[_]++,a[_].push(p)}}const l=new Int32Array(i).fill(-1);for(const u of r){if(o[u]===e){l[u]=n[u];continue}let d=0,f=0,p=0;for(const m of a[u])d+=t[3*m],f+=t[3*m+1],p+=t[3*m+2];let _=-1/0;for(const m of[...a[u]].sort((g,M)=>g-M)){const g=t[3*m]*d+t[3*m+1]*f+t[3*m+2]*p;g>_&&(_=g,l[u]=m)}}const c=jp(e),h=new Float64Array(i);for(const u of r)for(const d of a[u])h[u]=Math.max(h[u],Math.acos(Math.min(1,Math.max(-1,gs(t,d,l[u]))))+c);return{cells:e,owner:s,anchor:l,reach:h,size:o}}const Qp={clear:0,haze:1,fogged:2},ul={clear:1,refog:2.4,pulse:.9},Kr={clear:Math.round(ul.clear*Ct),refog:Math.round(ul.refog*Ct),pulse:Math.round(ul.pulse*Ct)};function Ra(n){if(!n)return()=>2;const e=new Map(n.files.map(t=>[t.fileId,Qp[t.state]]));return t=>e.get(t)??2}const Gr=n=>n.start+Kr[n.kind],em=n=>Gr(n)+(n.kind==="clear"?Kr.pulse:0);function Tx(n,e,t,i){if(!n||!e)return[];const s=Ra(n),r=Ra(e),o=[];for(const a of t){const l=s(a),c=r(a);c<l?o.push({fileId:a,kind:"clear",from:l,start:i}):c>l&&o.push({fileId:a,kind:"refog",from:l,start:i})}return o}function Rx(n,e,t){const i=new Map;for(const s of[...n,...e])i.set(s.fileId,s);return[...i.values()].filter(s=>em(s)>t).sort((s,r)=>s.fileId<r.fileId?-1:s.fileId>r.fileId?1:0)}function Cx(n,e,t){if(!e||t>=Gr(e))return{level:n,from:n,kind:0,progress:0};const i=Math.max(0,(t-e.start)/Kr[e.kind]);return{level:n,from:e.from,kind:e.kind==="clear"?1:2,progress:i}}function dl(n){let e=2166136261;for(let t=0;t<n.length;t++)e=Math.imul(e^n.charCodeAt(t),16777619);return e^=e>>>15,e=Math.imul(e,2246822507),e^=e>>>13,(e>>>0)/4294967296}function Px(n){const e=n.cells;return{fileIds:n.settlements.map(t=>t.fileId),territory:Ax(n.settlements.map(t=>t.cell),e),window:Ex(e)}}const tm=n=>n.reduce((e,t)=>t.level>e?t.level:e,0),Ca=3;function Lx(n,e,t){const{territory:i}=n,s=i.cells,r=t??new Float32Array(s*Ca*4),o=bs(s),a=tm(e);for(let l=0;l<s;l++){const c=i.owner[l],h=c>=0?e[c]:null;r.set([h?h.level:a,c>=0?i.anchor[c]:l,c>=0?i.reach[c]:0,0],l*4),r.set([h?h.kind:0,h?h.progress:0,h?h.from:a,0],(s+l)*4),r.set([o[3*l],o[3*l+1],o[3*l+2],c>=0?1:0],(2*s+l)*4)}return r}function Ix(n,e,t,i,s){if(i!==0)return null;let r=-1/0,o=-1,a=-1/0;for(const l of[...n.fileIds,...t]){const c=e.get(l);if(c?.kind!=="clear"||c.from!==Qp.fogged)continue;r=Math.max(r,Gr(c));const h=n.fileIds.indexOf(l);h>=0&&n.territory.anchor[h]>=0&&Gr(c)>=a&&(a=Gr(c),o=n.territory.anchor[h])}return o<0||s<r||s>=r+Kr.pulse?null:{cell:o,progress:(s-r)/Kr.pulse}}const Dx=n=>({fogged:n.fogged,haze:n.haze,clear:n.clear,total:n.total});function Hh(n,e){const t=n?.planets.find(i=>i.dirId===e);return t?Dx(t):null}function Nx(n){return n?[...n.planets,n.star].reduce((e,t)=>({fogged:e.fogged+t.fogged,haze:e.haze+t.haze,clear:e.clear+t.clear,total:e.total+t.total}),{fogged:0,haze:0,clear:0,total:0}):null}class Fx{tickets=0;applied=0;layoutHead=null;fog=null;events=[];mismatch=!1;prior=null;change={cleared:0,refogged:0};ticket(){return++this.tickets}apply(e,t,i,s,r){if(t<=this.applied)return!1;this.applied=t,this.mismatch=e!==null&&e.head!==this.layoutHead;const o=this.mismatch?null:e,a=Tx(this.fog??this.prior,o,i,s);return this.prior=null,this.change={cleared:a.filter(l=>l.kind==="clear").length,refogged:a.filter(l=>l.kind==="refog").length},this.events=Rx(this.events,r?a:[],s),this.fog=o,!0}setLayout(e,t){return this.layoutHead=e,t||(this.events=[]),!this.fog||this.fog.head===e?!1:(this.prior=this.fog,this.fog=null,this.mismatch=!0,this.events=[],this.change={cleared:0,refogged:0},!0)}prune(e){const t=this.events.filter(i=>em(i)>e);return t.length===this.events.length?!1:(this.events=t,!0)}settle(){return this.events.length===0?!1:(this.events=[],!0)}}const Hr={id:"cloud",density:.35,size:1,lift:1,float:.055,flat:.6,stretch:1},nm={id:"thin",density:.07,size:.7,lift:.5,float:.05,flat:.4,stretch:1},Ux=1500,fl=2,ti={size:.058,sizeCore:.04,sizeJitter:.01,lift:.2,liftCore:.9},Mi={edge:.35,off:.9,offJitter:.5,size:.5,sizeJitter:.25,lift:.5},Ox=7,pd=3,pl=.05,md=28,ml=.4,wo={amp:.6,freq:2.5},kx=1,Ps=.1,gl=.15;function im(n){return 1+n.float+n.size*n.flat*(.75+n.lift*.5)}function gd(n){const e=im(n),t=n.size*Math.max(n.stretch,1),i=n.size*n.flat,s=t>i?Math.min(1,e*i/(t*t-i*i)):1;return Math.sqrt(t*t*(1-s*s)+(e+i*s)**2)}function vd(n){const e=n.size*(ti.size+ti.sizeCore+ti.sizeJitter),t=n.lift*(ti.lift+ti.liftCore),i={flat:n.flat,stretch:n.stretch,float:n.float};return Math.max(gd({...i,size:e,lift:t}),gd({...i,size:e*(Mi.size+Mi.sizeJitter),lift:t*Mi.lift}))}const Bx=Math.max(vd(Hr),vd(nm)),xd={0:[0,0],1:[0,1],2:[1,0]},vl=n=>Math.min(1,Math.max(0,n));function zx(n,e,t,i){const[s,r]=xd[n.level];if(n.kind===0)return{cloud:s,mist:r,teal:!1};const[o,a]=xd[n.from];let l;return n.kind===1?l=vl(o===0&&s===0?(gl/2+i*(1-gl)-n.progress)/gl+.5:(e-(n.progress*(t+Ps)-Ps/2))/Ps+.5):l=1-vl((e-((1-n.progress)*(t+Ps)-Ps/2))/Ps+.5),{cloud:o*l+s*(1-l),mist:a*l+r*(1-l),teal:n.kind===1&&o>0&&l>0}}class _d{constructor(e,t,i){this.layer=i;const s=e.territory,r=s.cells,o=this.n=Math.max(r,Math.round(Ux/i.size**2)),a=bs(r),l=this.centres=bs(o),c=(S,v)=>l[3*S]*a[3*v]+l[3*S+1]*a[3*v+1]+l[3*S+2]*a[3*v+2],h=S=>{if(o===r)return S;let v=0;for(let x=1;x<r;x++)c(S,x)>c(S,v)&&(v=x);return v};this.owner=new Int32Array(o),this.fromAnchor=new Float64Array(o),this.fade=new Float64Array(o);for(let S=0;S<o;S++){const v=this.owner[S]=r>0?s.owner[h(S)]:-1;this.fromAnchor[S]=v>=0?Math.acos(Math.min(1,Math.max(-1,c(S,s.anchor[v])))):0,this.fade[S]=dl(`${i.id}|fade|${v>=0?e.fileIds[v]:""}|${S}`)}const u=Hi(t*31+5),d=Hi(t*17+9),f=Float64Array.from({length:o},(S,v)=>{const[x,C,R]=[l[3*v],l[3*v+1],l[3*v+2]];return Math.max(u(x*fl+4,C*fl,R*fl),d(x*.9,C*6+2,R*.9))}),p=(S,v)=>f[S]-f[v]||S-v,_=Array.from({length:o},(S,v)=>v).sort(p),m=f[_[Math.min(o-1,Math.round(o*(1-i.density)))]];this.gap=Uint8Array.from(f,S=>S<m?1:0);const g=new Map;for(let S=0;S<o;S++){const v=g.get(this.owner[S]);v?v.push(S):g.set(this.owner[S],[S])}for(const S of g.values()){const v=[...S].sort(p).reverse(),x=S.length*Hr.density*kx,C=i.id===Hr.id?x:S.length*i.density;for(let R=0;R<Math.min(Math.max(1,Math.ceil(C-1e-9)),v.length);R++)this.gap[v[R]]=0;if(i.id!==Hr.id)for(let R=Math.floor(x+1e-9);R<v.length;R++)this.gap[v[R]]=1}this.noiseCore=f.map(S=>Math.min(1,Math.max(0,(S-m+.012)*Ox)));const M=Array.from({length:md},(S,v)=>{const x=I=>dl(`sky|mass|${I}|${t}|${v}`)-.5,C=1-2*(v+.5)/md,R=Math.sqrt(1-C*C),L=v*Math.PI*(3-Math.sqrt(5));return[Math.cos(L)*R+x("x")*ml,C+x("y")*ml,Math.sin(L)*R+x("z")*ml]}),T=Hi(t*13+1),y=Hi(t*19+2),A=Hi(t*23+3);this.massCell=Int32Array.from({length:o},(S,v)=>{const[x,C,R]=[l[3*v],l[3*v+1],l[3*v+2]],L=wo.freq,I=[x+(T(x*L,C*L,R*L)-.5)*wo.amp,C+(y(x*L,C*L,R*L)-.5)*wo.amp,R+(A(x*L,C*L,R*L)-.5)*wo.amp];let D=0,E=-1/0;return M.forEach((N,O)=>{const U=(I[0]*N[0]+I[1]*N[1]+I[2]*N[2])/Math.hypot(N[0],N[1],N[2]);U>E&&(E=U,D=O)}),D}),this.clumps=Array.from({length:o},(S,v)=>{const x=X=>dl(`${i.id}|${X}|${t}|${v}`),C=[l[3*v]+(x("x")-.5)*pl,l[3*v+1]+(x("y")-.5)*pl,l[3*v+2]+(x("z")-.5)*pl],R=Math.hypot(C[0],C[1],C[2]),[L,I,D]=[C[0]/R,C[1]/R,C[2]/R],E=Math.hypot(D,L),N=E>1e-9?[D/E,0,-L/E]:[1,0,0],O=[I*N[2]-D*N[1],D*N[0]-L*N[2],L*N[1]-I*N[0]],U=[0,1,2].map(X=>({ang:x(`a${X}`)*Math.PI*2,off:x(`o${X}`),size:x(`z${X}`)}));return{dir:C,east:N,north:O,size:x("s"),count:x("n"),sats:U}})}layer;n;centres;owner;fromAnchor;fade;gap;noiseCore;massCell;clumps;covers(e,t,i){const s=e.territory;return Array.from({length:this.n},(r,o)=>{const a=this.owner[o],l=a>=0?t[a]:{level:i,from:i,kind:0,progress:0},c=zx(l,this.fromAnchor[o],a>=0?s.reach[a]:0,this.fade[o]);return this.gap[o]&&(c.cloud=0,c.mist=0),c.cloud<=0&&(c.teal=!1),c})}puffs(e,t){const i=this.layer,s=this.anchors(e),r=this.edgeDistance(e),o={flat:i.flat,stretch:i.stretch,float:i.float};for(let a=0;a<this.n;a++){const l=e[a];if(l<=0)continue;const c=this.clumps[a],h=s[a],u=Math.min(this.noiseCore[a],(r[a]-1)/pd),d=i.size*(ti.size+u*ti.sizeCore+c.size*ti.sizeJitter)*(.4+.6*l),f=i.lift*(ti.lift+u*ti.liftCore)*(.7+.3*l),p=t(a);p.push({dir:c.dir,size:d,lift:f,...o,anchor:h});const _=u<Mi.edge?2+Math.floor(c.count*2):1;for(const m of c.sats.slice(0,_)){const g=d*(Mi.off+m.off*Mi.offJitter),M=Math.cos(m.ang)*g*1.4*i.stretch,T=Math.sin(m.ang)*g*.7,y=[c.dir[0]+c.east[0]*M+c.north[0]*T,c.dir[1]+c.east[1]*M+c.north[1]*T,c.dir[2]+c.east[2]*M+c.north[2]*T];p.push({dir:y,size:d*(Mi.size+m.size*Mi.sizeJitter),lift:f*Mi.lift,...o,anchor:h})}}}edgeDistance(e){const t=Ac(this.n),i=pd+1,s=new Int32Array(this.n).fill(i);let r=[];for(let o=0;o<this.n;o++)e[o]<=0&&(s[o]=0,r.push(o));for(let o=1;o<i&&r.length>0;o++){const a=[];for(const l of r)for(const c of t[l])s[c]>o&&(s[c]=o,a.push(c));r=a}return s}anchors(e){const t=this.centres,i=Ac(this.n),s=new Int32Array(this.n).fill(-1),r=new Array(this.n).fill(null);for(let o=0;o<this.n;o++){if(e[o]<=0||s[o]>=0)continue;const a=[],l=[o];for(s[o]=o;l.length;){const _=l.pop();a.push(_);for(const m of i[_])e[m]>0&&s[m]<0&&this.massCell[m]===this.massCell[o]&&(s[m]=o,l.push(m))}const c=[0,0,0];for(const _ of a)c[0]+=t[3*_],c[1]+=t[3*_+1],c[2]+=t[3*_+2];const h=Math.hypot(c[0],c[1],c[2])||1,u=[c[0]/h,c[1]/h,c[2]/h];let d=1;for(const _ of a)d=Math.min(d,u[0]*t[3*_]+u[1]*t[3*_+1]+u[2]*t[3*_+2]);const f=1+this.layer.float-Math.min(.5,Math.max(.06,Math.acos(Math.min(1,d))*1.1)),p=[u[0]*f,u[1]*f,u[2]*f];for(const _ of a)r[_]=p}return r}}class Gx{constructor(e,t){this.plan=e,this.seed=t,this.grids={cloud:new _d(e,t,Hr),mist:new _d(e,t,nm)}}plan;seed;grids;sites(e){return this.grids[e].n}owners(e){return this.grids[e].owner}covers(e,t){return this.grids[t].covers(this.plan,e,tm(e))}at(e){const t=this.covers(e,"cloud"),i=this.covers(e,"mist").map(c=>c.mist),s=[],r=[],o=[],a=t.map(c=>c.cloud);this.grids.cloud.puffs(a,c=>t[c].teal?r:s),this.grids.mist.puffs(i,()=>o);const l=c=>c.filter(h=>h>0).length/c.length;return{cloud:s,teal:r,mist:o,cloudCover:l(a),mistCover:l(i)}}}const sm=2,rm=.8,om=.35,am=.15,Hx=.35,Md=om+am,Pa=.35*rm;function ws(n,e,t){if(e==="star"){const{moonlets:s,radius:r}=n.star;return{centre:[0,0,0],radius:r,reach:s.length>0?s[0].orbit+Br:r}}const i=n.planets.find(s=>s.dirId===e);return i?{centre:si(i,t),radius:i.radius,reach:Math.max(za(i),i.radius*Bx)}:null}function Zr(n,e,t){const i=ws(n,e,t);return i?{centre:i.centre,reach:n.debrisHomes?.includes(e)?zh(Bh(e,i.reach,i.radius),i.radius).outer:i.reach}:null}function Tc(n,e,t,i){const s=Zr(n,e,i);if(!s)return null;const r=fr((t^1540483477)>>>0),o=r(),a=r()*Math.PI*2,l=(r()*2-1)*Hx,c=r(),h=s.reach+om+am*c,u=o*Math.PI*2+Ei(i,sm),d=[Math.cos(a),0,-Math.sin(a)],f=[Math.sin(a)*Math.cos(l),Math.sin(l),Math.cos(a)*Math.cos(l)],p=[0,1,2].map(_=>h*(Math.cos(u)*d[_]+Math.sin(u)*f[_]));return{centre:[s.centre[0]+p[0],s.centre[1]+p[1],s.centre[2]+p[2]],yaw:Math.atan2(p[0],p[2])}}const Eo=["bottom-left","bottom-right","top-left","top-right"],Dt={side:8,bottom:40,top:56},yd=48,Vx=.5,$x=.1;function Wx(n,e,t,i,s,r){const o=Zr(n,e,i);if(!o)return[];const a=Js/sm;return[i,...Array.from({length:yd},(c,h)=>h*a/yd)].flatMap(c=>{const h=Tc(n,e,t,c),u=Zr(n,e,c),d=Vt(s,[0,1,2].map(m=>o.centre[m]+h.centre[m]-u.centre[m]));if(!d)return[];const f=Pn(Pa,d.depth,bt(s))*(r.h/2),p=r.x+(d.x+1)/2*r.w,_=r.y+(1-d.y)/2*r.h;return[{x:p-f,y:_-f,w:2*f,h:2*f}]})}function Xx(n,e){const{w:t,h:i}=e.panel,s=n.endsWith("left")?Dt.side:e.window.w-Dt.side-t,r=n.startsWith("bottom")?e.window.h-Dt.bottom-i:n==="top-left"?e.topLeft:Dt.top;return{x:s,y:r,w:t,h:i}}const xl=(n,e)=>Math.max(0,Math.min(n.x+n.w,e.x+e.w)-Math.max(n.x,e.x))*Math.max(0,Math.min(n.y+n.h,e.y+e.h)-Math.max(n.y,e.y));function qx(n,e){const t=Xx(n,e),i=e.track.reduce((o,a)=>a.w>0&&a.h>0?Math.max(o,xl(a,t)/(a.w*a.h)):o,0),s=xl(t,{x:0,y:0,w:e.window.w,h:e.window.h}),r=e.others.reduce((o,a)=>o+xl(t,a),t.w*t.h-s);return{worst:i,clash:r}}const Ls=n=>(n.worst>Vx?2:0)+(n.clash>0?1:0);function Vh(n,e){const t=new Map(Eo.map(l=>[l,qx(l,n)])),i=l=>t.get(l);if(e!==null&&i(e).worst===0&&i(e).clash===0)return e;const s=(l,c)=>Ls(i(l))-Ls(i(c))||i(l).worst-i(c).worst||i(l).clash-i(c).clash||Eo.indexOf(l)-Eo.indexOf(c),r=[...Eo].sort(s)[0];if(e===null)return r;const o=i(r),a=i(e);return Ls(o)<Ls(a)||Ls(o)===Ls(a)&&o.worst+$x<=a.worst?r:e}function Oe(n){const e=document.getElementById(n);if(!e)throw new Error(`#${n} missing from index.html`);return e}const _l={kind:"loading"},Yx="file detail is for agent sessions only",$h=(n,e,t)=>`${n} ${n===1?e:t}`,or=n=>$h(n,"edit","edits"),Kx=/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]|(?! )\p{Zs}/gu;function Jr(n){return n.replace(/\\/g,"\\\\").replace(Kx,e=>`\\u{${e.codePointAt(0).toString(16)}}`)}function Zx(n){const e=[];for(const t of[...n].sort((i,s)=>Lh(i.path,s.path))){const i=t.path.lastIndexOf("/"),s=i<0?"":t.path.slice(0,i),r={name:Jr(t.path.slice(i+1)),edits:or(t.edits)},o=e.at(-1);o&&o.raw===s?o.files.push(r):e.push({raw:s,folder:s===""?"top level":Jr(`${s}/`),files:[r]})}return e.map(({folder:t,files:i})=>({folder:t,files:i}))}function Jx(n){return n.otherFiles===0?null:`${$h(n.otherFiles,"other file","other files")} not at HEAD (deleted, renamed, excluded, on another branch or in a removed worktree): ${or(n.otherEdits)}`}function jx(n,e){const t=Math.max(0,...n);return n.map(i=>i<=0||t===0?0:Math.max(1,Math.ceil(i*e/t)))}function Qx(n){if(n.kind==="loading")return null;if(n.kind==="failed")return`session files unavailable: ${n.text}`;if(n.kind==="note")return n.text;const e=n.detail;if(e.files.length===0&&e.otherFiles===0)return"this session edited no files";const t=e.files.reduce((s,r)=>s+r.edits,0),i=[`${e.files.length} at HEAD with ${or(t)}`];return e.otherFiles>0&&i.push(`${$h(e.otherFiles,"other file","other files")} with ${or(e.otherEdits)}`),`this session's files: ${i.join(", ")}`}function Ml(n,e){const t=Math.floor(n),i=Math.floor(t/1e3),s=o=>String(o).padStart(2,"0"),r=`${Math.floor(i/3600)}:${s(Math.floor(i%3600/60))}:${s(i%60)}`;return e?`${r}.${String(t%1e3).padStart(3,"0")}`:r}function e_(n){const e=n.buckets.reduce((l,c)=>l+c,0),t=$n(n.startedAt);if(e===0)return`no edits from ${t} to ${$n(n.endedAt)}`;if(n.spanMs===0)return e===1?`1 edit, at ${t}`:`${or(e)}, all at ${t}`;const i=n.buckets.length,s=(n.spanMs+1)/i,r=s<1e3,o=l=>Math.ceil(l*(n.spanMs+1)/i),a=n.buckets.flatMap((l,c)=>l>0?[`${l} in ${Ml(o(c),r)}–${Ml(o(c+1),r)}`]:[]);return`${or(e)} from ${t} to ${$n(n.endedAt)}, in ${i} slices of ${Ml(s,r)}: ${a.join(", ")} after the start`}function t_(n,e,t){return n instanceof Error?{kind:"failed",text:n instanceof Mt?n.title:"something went wrong"}:n.ok?n.key!==e||n.head!==t?{kind:"failed",text:"the answer was for another session or scan"}:n.needsRescan?{kind:"note",text:"rescan to see this session's files"}:{kind:"ready",detail:n}:n.error==="unknown-head"?{kind:"failed",text:"the repository was rescanned; the drones will follow the next update"}:{kind:"note",text:"no file detail for this session"}}const yl={kind:"loading"},n_="rescan to see this crew member's planets and files",i_="a touch is one of their commits in the scan window that changed it",lm=n=>`${n} ${n===1?"touch":"touches"}`;function s_(n,e){const t=[["name",Yr(n,120)],["role",n.captain?"captain: you":"teammate"]];return t.push(["last active",e?.lastActive?$n(e.lastActive):e?.needsRescan?"rescan to see":"…"]),t}function r_(n,e){const t=n.planets.map(i=>({star:i.home==="star",name:i.home==="star"?"the star (root files)":e(i.home)??"a body not on this map",n:i.touches}));return t.sort((i,s)=>Number(s.star)-Number(i.star)||oi(i.name,s.name)),t.map(i=>({name:i.star?i.name:Jr(i.name),touches:lm(i.n)}))}function o_(n){const e=[];for(const t of[...n].sort((i,s)=>Lh(i.path,s.path))){const i=t.path.lastIndexOf("/"),s=i<0?"":t.path.slice(0,i),r={name:Jr(t.path.slice(i+1)),edits:lm(t.touches)},o=e.at(-1);o&&o.raw===s?o.files.push(r):e.push({raw:s,folder:s===""?"top level":Jr(`${s}/`),files:[r]})}return e.map(({folder:t,files:i})=>({folder:t,files:i}))}function a_(n){return n.otherFiles===0?null:`${n.otherFiles} other ${n.otherFiles===1?"path":"paths"} they changed ${n.otherFiles===1?"is":"are"} not at HEAD (deleted, or renamed where history can't follow)`}function l_(n,e){if(n.kind==="loading")return null;if(n.kind==="failed")return`crew member's files unavailable: ${n.text}`;if(n.kind==="note")return n.text;const t=n.detail;return t.planets.length===0&&t.files.length===0&&t.otherFiles===0?`${Yr(e)} touched no files in the scan window`:`showing what ${e.captain?"you":Yr(e)} touched in the scan window`}function c_(n,e,t){return n instanceof Error?{kind:"failed",text:n instanceof Mt?n.title:"something went wrong"}:n.ok?n.person!==e||n.head!==t?{kind:"failed",text:"the answer was for another crew member or scan"}:n.needsRescan?{kind:"note",text:n_}:{kind:"ready",detail:n}:n.error==="unknown-head"?{kind:"failed",text:"the repository was rescanned; the crew will follow the next update"}:{kind:"note",text:"no detail for this crew member"}}const It=(n,e,t)=>{const i=document.createElement(n);return e!==void 0&&(i.textContent=e),t!==void 0&&(i.className=t),i},Sd=n=>{const e=It("ul");for(const t of n){const i=It("li");i.append(It("span",t.name,"name"),It("span",t.touches,"n")),e.append(i)}return e};function h_(n,e){if(n.kind==="loading")return[It("p","loading planets and files…","note")];if(n.kind!=="ready")return[It("p",n.text,"note")];const t=n.detail,i=[],s=r_(t,e);s.length>0&&i.push(It("h3","planets touched"),Sd(s));const r=o_(t.files);r.length>0&&i.push(It("h3","files touched"));for(const a of r)i.push(It("p",a.folder,"folder"),Sd(a.files.map(l=>({name:l.name,touches:l.edits}))));const o=a_(t);return o!==null&&i.push(It("p",o,"note")),s.length===0&&r.length===0&&o===null?i.push(It("p","no files touched in the scan window","note")):i.push(It("p",i_,"note")),i}class u_{root=Oe("crew-panel");section=null;rows=null;member=null;at=null;onClose=()=>{};constructor(){this.root.addEventListener("keydown",e=>{e.key==="Escape"&&(e.preventDefault(),this.onClose())})}get open(){return!this.root.hidden}show(e,t=!0){this.member=e;const i=It("h2",e.captain?"you, the captain":"crew member"),s=It("button","close");s.type="button",s.addEventListener("click",()=>this.onClose());const r=It("div",void 0,"top");r.append(i,s),this.rows=It("dl"),this.fillRows(null),this.section=It("section",void 0,"detail");const o=this.root.contains(document.activeElement);this.root.replaceChildren(r,this.rows,this.section),this.root.hidden=!1,(t||o)&&s.focus({preventScroll:!0})}showDetail(e,t){this.fillRows(e.kind==="ready"?e.detail:null,e.kind==="note"),this.section?.replaceChildren(...h_(e,t))}fillRows(e,t=!1){if(!this.rows||!this.member)return;const i=s_(this.member,e).map(([s,r])=>s==="last active"&&t?[s,"unknown"]:[s,r]);this.rows.replaceChildren(...i.flatMap(([s,r])=>[It("dt",s),It("dd",r)]))}get docked(){return this.at?.corner??null}size(){const e=this.root.getBoundingClientRect();return{w:e.width,h:e.height}}dock(e,t){const i=e==="top-left"?t:Dt.top;if(this.at?.corner===e&&this.at.top===i)return;const s=e.endsWith("left"),r=e.startsWith("bottom"),o=this.root.style;o.left=s?`${Dt.side}px`:"auto",o.right=s?"auto":`${Dt.side}px`,o.bottom=r?`${Dt.bottom}px`:"auto",o.top=r?"auto":`${i}px`,this.at={corner:e,top:i}}hide(){this.root.hidden=!0,this.root.replaceChildren(),this.section=null,this.rows=null,this.member=null;for(const e of["left","right","top","bottom"])this.root.style[e]="";this.at=null}}const d_=["shell","trim","metal","gold"],cm=8,hm=9,Vr=2,Rc=4,At=n=>{const e=Number(n).toFixed(5).replace(/0+$/,"").replace(/\.$/,".0");return e==="-0.0"?"0.0":e},f_=n=>`vec2(${At(n[0])}, ${At(n[1])})`,An=n=>`vec3(${At(n[0])}, ${At(n[1])}, ${At(n[2])})`,Sl=n=>`vec4(${n.map(At).join(", ")})`,Yn=(n,e)=>`${n}[${e.length}](${e.join(", ")})`;function _r(n){switch(n.kind){case"cone":return`sdRoundCone(p, ${An(n.a)}, ${An(n.b)}, ${At(n.r1)}, ${At(n.r2)})`;case"capcone":return`(sdCappedCone(p - ${An(n.c)}, ${At(n.h)}, ${At(n.r1-n.round)}, ${At(n.r2-n.round)}) - ${At(n.round)})`;case"sphere":return`(length(p - ${An(n.c)}) - ${At(n.r)})`;case"ellipsoid":return`sdEllipsoid(p - ${An(n.c)}, ${An(n.r)})`;case"ring":return`sdRing(p - ${An(n.c)}, ${An(n.n)}, ${At(n.R)}, ${At(n.r)})`;case"fin":return`(${Array.from({length:n.n},(t,i)=>`sdFin(p, ${At(n.yaw0+i*2*Math.PI/n.n)}, ${n.pts.map(f_).join(", ")}, ${At(n.t)})`).reduce((t,i)=>`min(${t}, ${i})`)} - ${At(n.round)})`}}function p_(n){const e=(t,i)=>[[t[0]-i[0],t[1]-i[1],t[2]-i[2]],[t[0]+i[0],t[1]+i[1],t[2]+i[2]]];switch(n.kind){case"cone":{const t=[0,1,2].map(s=>Math.min(n.a[s]-n.r1,n.b[s]-n.r2)),i=[0,1,2].map(s=>Math.max(n.a[s]+n.r1,n.b[s]+n.r2));return[t,i]}case"capcone":{const t=Math.max(n.r1,n.r2);return e(n.c,[t,n.h,t])}case"sphere":return e(n.c,[n.r,n.r,n.r]);case"ellipsoid":return e(n.c,n.r);case"ring":return e(n.c,[n.R+n.r,n.R+n.r,n.R+n.r]);case"fin":{const t=Math.max(...n.pts.map(s=>s[0]))+n.t+n.round,i=n.pts.map(s=>s[1]);return[[-t,Math.min(...i)-n.round,-t],[t,Math.max(...i)+n.round,t]]}}}function Xa(n,e=.06){const t=n.parts.map(p_);for(const r of n.flames)t.push([[r.a[0]-r.r-.1,r.a[1]-r.len*1.3-.05,r.a[2]-r.r-.1],[r.a[0]+r.r+.1,r.a[1]+r.r,r.a[2]+r.r+.1]]);const i=[0,1,2].map(r=>Math.min(...t.map(o=>o[0][r]))-e),s=[0,1,2].map(r=>Math.max(...t.map(o=>o[1][r]))+e);return{lo:i,hi:s}}const m_=`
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
`;function g_(n){const{lo:e,hi:t}=Xa(n),i=n.parts,s=n.windows,r=n.bands,o=n.lights,a=n.flames;if(i.length===0)throw new Error("a ship spec needs a part");if(i.length>31)throw new Error("too many parts for a window host mask");if(a.length>Vr)throw new Error("too many flames");if(o.length>Rc)throw new Error("too many lights");const l=i.map(p=>p.id),c=p=>{const _=l.indexOf(p);if(_<0)throw new Error(`no part ${p}`);return _};let h=`float d = ${_r(i[0])};
`;for(const p of i.slice(1))h+=p.k>0?`    d = smin(d, ${_r(p)}, ${At(p.k)});
`:`    d = min(d, ${_r(p)});
`;let u=`float best = ${_r(i[0])}; int part = 0; float e;
`;i.slice(1).forEach((p,_)=>{u+=`    e = ${_r(p)}; if (e < best) { best = e; part = ${_+1}; }
`});const d=p=>String(d_.indexOf(p)),f=p=>p.reduce((_,m)=>_|1<<c(m),0);return`
  const vec3 BMIN = ${An(e)};
  const vec3 BMAX = ${An(t)};
  uniform float uFlameL[${Vr}]; // each flame's current length (design units)
  uniform vec2 uFlameW[${Vr}]; // and its tip's wobble (x, z)
  uniform float uLightOn[${Rc}];
  ${m_}
  float hull(vec3 p) {
    ${h}    return d;
  }
  int partOf(vec3 p) {
    ${u}    return part;
  }
  ${a.length?`
  const vec3 FLAME_A[${a.length}] = ${Yn("vec3",a.map(p=>An(p.a)))};
  const float FLAME_R[${a.length}] = ${Yn("float",a.map(p=>At(p.r)))};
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
  const int SLOT_OF[${i.length}] = ${Yn("int",i.map(p=>d(p.slot)))};
  ${s.length?`
  const vec4 CW_C[${s.length}] = ${Yn("vec4",s.map(p=>Sl([...p.c,Math.cos(p.angle)])))}; // a round window on a sphere: centre, cos of its angular radius
  const vec4 CW_N[${s.length}] = ${Yn("vec4",s.map(p=>Sl([...p.n,Math.cos(p.angle+p.frame)])))}; // its axis, cos of the rim's outer edge
  const int CW_MASK[${s.length}] = ${Yn("int",s.map(p=>String(f(p.hosts))))}; // the parts it may cut (never its rim)
  const int CW_SLOT[${s.length}] = ${Yn("int",s.map(p=>d(p.frameSlot)))};`:""}
  ${r.length?`
  const vec3 BAND[${r.length}] = ${Yn("vec3",r.map(p=>An([p.part==="*"?-1:c(p.part),p.y0,p.y1])))};
  const int BAND_SLOT[${r.length}] = ${Yn("int",r.map(p=>d(p.slot)))};`:""}
  ${o.length?`const vec4 LIGHT[${o.length}] = ${Yn("vec4",o.map(p=>Sl([...p.c,p.r])))};`:""}
  int paint(vec3 p, int part, out int light) {
    light = -1;
    ${o.length?`for (int i = 0; i < ${o.length}; i++) if (distance(p, LIGHT[i].xyz) < LIGHT[i].w + 0.02) { light = i; return ${hm}; }`:""}
    ${s.length?`for (int i = 0; i < ${s.length}; i++) {
      if (((CW_MASK[i] >> part) & 1) == 0) continue;
      float ca = dot(normalize(p - CW_C[i].xyz), CW_N[i].xyz);
      if (ca > CW_C[i].w) return ${cm};
      if (ca > CW_N[i].w) return CW_SLOT[i];
    }`:""}
    ${r.length?`for (int i = 0; i < ${r.length}; i++) if ((int(BAND[i].x) == part || BAND[i].x < 0.0) && p.y > BAND[i].y && p.y < BAND[i].z) return BAND_SLOT[i];`:""}
    return SLOT_OF[part];
  }
`}const Ao=.25,Lr=Xa(kp(Oh),0),bl=Math.max(...[Lr.lo[0],Lr.lo[2],Lr.hi[0],Lr.hi[2]].map(Math.abs))*Vn,v_=Lr.lo[1]*Vn;function um(n){const e=[-Math.cos(aa.yaw),0,Math.sin(aa.yaw)],i=Zr(n,"star",0).reach+Md+Pa+Ao+bl,s=i-bl,r=i+bl;let o=Ao;for(const l of n.planets){const c=Zr(n,l.dirId,0).reach+Md+Pa+Ao,h=Math.max(0,l.orbit-r,s-l.orbit);h<c&&(o=Math.max(o,Math.sqrt(c*c-h*h)+Ao))}const a=.07*Vn;return{centre:[e[0]*i,o-v_+a,e[2]*i],yaw:aa.yaw}}function x_(n,e){return e?dm(Es(n,0),e,0,.07):[]}function dm(n,e,t,i){const{lo:s,hi:r}=Xa(e,0),o=[];for(const a of[s[0],r[0]])for(const l of[s[1]-i,r[1]+i])for(const c of[s[2],r[2]])o.push(La(n,[a,l,c],t));return o}function __(n,e,t,i,s,r){const o=Es(n,t),a=[...dm(o,e,Ln(t)*Ci,0),o.centre].map(c=>Vt(i,c));return a.some(c=>c===null)?null:{x:(a.at(-1).x+1)/2*s,y:(1-Math.min(...a.map(c=>c.y)))/2*r}}function M_(n,e,t){const i=e?.parts.find(d=>d.id==="body"),s=e?.parts.find(d=>d.id==="nose");if(!e||i?.kind!=="cone")return[];const r=Es(n,t),o=Ln(t)*Ci,[a,l,c]=[i.a[1],i.b[1],i.r1],h=Math.max(1,Math.ceil((l-a)/(c/2))),u=Array.from({length:h+1},(d,f)=>({centre:La(r,[0,a+(l-a)*f/h,0],o),radius:c*Vn}));if(s?.kind==="cone")for(const[d,f]of[[s.a,s.r1],[s.b,s.r2]])u.push({centre:La(r,d,o),radius:f*Vn});return u}function Es(n,e,t=um(n)){const i=Dh(e),s=Math.cos(i),r=Math.sin(i),[o,a,l]=t.centre;return{centre:[o*s+l*r,a,l*s-o*r],yaw:t.yaw+i}}function La(n,e,t){const i=Math.cos(n.yaw),s=Math.sin(n.yaw),r=e[0]*Vn,o=(e[1]+Fp(t).bob)*Vn,a=e[2]*Vn;return[n.centre[0]+r*i+a*s,n.centre[1]+o,n.centre[2]-r*s+a*i]}function y_(n,e){const t=Math.cos(n.yaw),i=Math.sin(n.yaw);return[e[0]*t+e[2]*i,e[1],-e[0]*i+e[2]*t]}function Cc(n,e,t){return n.rims.map(i=>({centre:La(e,i.c,t),normal:y_(e,i.n),radius:i.R*Vn}))}function S_(n,e,t,i,s,r){const o=um(n),a=cn*Ct/bd;return Array.from({length:bd},(l,c)=>i+c*a).flatMap(l=>{const c=Cc(e,Es(n,l,o),Ln(l)*Ci)[t],h=c?Vt(s,c.centre):null;if(!c||!h)return[];const u=Pn(c.radius,h.depth,bt(s))*(r.h/2),d=r.x+(h.x+1)/2*r.w,f=r.y+(1-h.y)/2*r.h;return[{x:d-u,y:f-u,w:2*u,h:2*u}]})}const bd=8,wl=n=>n.slice(0,7),b_=n=>{if(n.hidden)return null;const e=n.getBoundingClientRect();return e.width>0&&e.height>0?{x:e.left,y:e.top,w:e.width,h:e.height}:null},To=n=>n instanceof Mt?n.title:"something went wrong";class w_{constructor(e){this.host=e,this.panel.onClose=()=>{this.deselect(),e.release()}}host;panel=new u_;line=Oe("crew-hud");data=null;seating=null;gen=0;note="";detail=null;detailGen=0;async refresh(e){if(e===null)return;const t=++this.gen;this.dropDetail(),this.selected()&&this.panel.showDetail(yl,this.nameOf),this.data&&this.data.head!==e&&(this.data=null,this.seating=null,this.deselect());let i;try{i=await this.host.client.crew()}catch(r){i=r instanceof Error?r:new Error(String(r))}if(t!==this.gen)return;const s=this.data?.head===e?this.data:null;i instanceof Error?(this.note=`update failed: ${To(i)}`,this.host.announce(`crew unavailable: ${To(i)}`),await this.apply(s,e,t)):i.head!==e?(this.note=`update of ${wl(i.head)} not applied: other scan`,this.host.announce(`crew not applied: it is of ${wl(i.head)} but the layout of ${wl(e)} (different scans); waiting for the next update`),await this.apply(s,e,t)):(this.note="",await this.apply(i,e,t))}async apply(e,t,i){const s=e?Gp(e):null;let r;try{r=await this.host.view.setCrew(s?s.seats.map(Hp):[],s?.extra??0,t)}catch(l){if(i!==this.gen)return;this.host.announce(`crew not drawn: ${To(l)}`),this.selected()&&this.panel.showDetail({kind:"failed",text:`the ship could not be drawn (${To(l)}); this crew member's files will show after the next update`},this.nameOf);return}if(!r||i!==this.gen)return;const o=this.seating?.seats.length??0;this.data=e,this.seating=s,this.line.textContent=(s?qv(s):"crew: none loaded")+(this.note?` (${this.note})`:""),(s?.seats.length??0)!==o&&this.host.reframe();const a=this.selected();a?this.showPanel(a,!1):this.deselect(),this.host.redraw()}nameOf=e=>this.host.view.model?.planets.find(t=>t.dirId===e)?.path??null;showPanel(e,t=!0,i=t){this.host.view.selectedName=e.captain?"you":Yr(e,24),this.panel.show(e,t),this.showDetail(e,i)}showDetail(e,t){const i=this.data?.head;if(i===void 0)return;const s=this.detail;if(s&&s.person===e.person&&s.head===i&&s.state.kind!=="failed"){this.panel.showDetail(s.state,this.nameOf),t&&this.say(s.state,e,!0);return}this.loadDetail(e,i,t)}say(e,t,i){const s=l_(e,t);s!==null&&(i||e.kind==="failed")&&this.host.announce(s)}async loadDetail(e,t,i){const s=++this.detailGen;this.detail={person:e.person,head:t,state:yl,gen:s},this.panel.showDetail(yl,this.nameOf);let r;try{r=await this.host.client.crewDetail(e.person,t)}catch(a){r=a instanceof Error?a:new Error(String(a))}if(s!==this.detailGen||this.host.view.selectedPerson!==e.person||this.data?.head!==t){this.detail?.gen===s&&(this.detail=null);return}const o=c_(r,e.person,t);this.detail={person:e.person,head:t,state:o,gen:s},this.panel.showDetail(o,this.nameOf),this.say(o,e,i)}pick(e,t,i,s){const r=this.host.view.pickCrewAt(e,t,i,s),o=r===null?void 0:this.seating?.seats.find(a=>a?.person===r)??void 0;return o?(this.host.view.selectedPerson=o.person,this.host.announce(o.captain?"selected you, the captain":`selected crew member ${Yr(o)}`),this.showPanel(o),this.host.redraw(),!0):!1}dock(e,t,i){if(!this.panel.open)return;const s=this.host.view,r=s.model,o=s.crewSpec,a=s.crewSeat(s.selectedPerson);if(!r||!o||a===null)return;const l=s.labels.canvas,c=l.getBoundingClientRect();if(c.width===0||c.height===0||l.height===0)return;const h=Math.round(c.top+s.infoEnd(i)*c.height/l.height+Dt.side),u={track:S_(r,o,a,e,t,{x:c.left,y:c.top,w:c.width,h:c.height}),panel:this.panel.size(),window:{w:innerWidth,h:innerHeight},topLeft:h,others:this.host.others().flatMap(d=>b_(d)??[])};this.panel.dock(Vh(u,this.panel.docked),h)}selected(){const e=this.host.view.selectedPerson;return e===null?void 0:this.seating?.seats.find(t=>t?.person===e)??void 0}dropDetail(){this.detailGen++,this.detail=null}deselect(){if(this.dropDetail(),this.host.view.selectedPerson===null&&!this.panel.open)return;this.host.view.selectedPerson=null,this.host.view.selectedName="";const e=this.panel.open&&Oe("crew-panel").contains(document.activeElement);this.panel.hide(),e&&this.host.release(),this.host.redraw()}}const E_={0:"intact",1:"weathered",2:"broken"},A_=12,wd={perLoop:8,duty:.22},fn={flash:.2,fade:.5,shrink:.45,end:1.2},T_=1,El=2,R_={0:0,1:.3,2:.5},C_=75*Math.PI/180,P_=.3,L_=625341585,ar=Math.PI*2;function I_(n,e){const t=[...new Set(e)].sort(Xh);return t.join("\0")===(n.debrisHomes??[]).join("\0")?n:{...n,debrisHomes:t}}function D_(n){return(n.debrisHomes??[]).flatMap(e=>{const t=ws(n,e,0);if(!t)return[];const i=zh(Bh(e,t.reach,t.radius),t.radius).outer,[s,r,o]=t.centre;return[[s+i,r,o],[s-i,r,o],[s,r+i,o],[s,r-i,o],[s,r,o+i],[s,r,o-i]]})}function Wh(n,e){const t=ws(n,e,0);return t?{radius:t.radius,...zh(Bh(e,t.reach,t.radius),t.radius)}:null}const Xh=(n,e)=>n<e?-1:n>e?1:0,N_=n=>[...n].sort((e,t)=>t.lines-e.lines||t.ageStep-e.ageStep||Xh(e.id,t.id)),Ed=n=>{const e=Math.hypot(n[0],n[1],n[2])||1;return[n[0]/e,n[1]/e,n[2]/e]},Al=n=>{const e=n()*2-1,t=n()*ar,i=Math.sqrt(1-e*e);return[Math.cos(t)*i,e,Math.sin(t)*i]},Tl=(n,e)=>(1+Math.floor(n()*e))*(n()<.5?-1:1);function fm(n,e){const t=qp(n.cls,n.lines),i=fr((n.seed^L_)>>>0),s=t.scale*e.radius,r=t.parts.filter(Ss),o=t.parts.filter(y=>!Ss(y)),a=n.ageStep===2,{lo:l,hi:c}=Wa(r),h=[(l[0]+c[0])/2,(l[1]+c[1])/2,(l[2]+c[2])/2],u=Yp(r).map(y=>{const A=Kp(r,y),S=[A[0]-h[0],A[1]-h[1],A[2]-h[2]],v=Math.hypot(...S)>.001?Ed(S):Al(i),x=Ed([v[0]+(i()-.5)*.6,v[1]+(i()-.5)*.6,v[2]+(i()-.5)*.6]),C=a?(.32+(Zp-.32)*i())*t.spread:0,R={axis:Al(i),turns:a?Tl(i,El):0,off:a?i():0};return{id:y,centre:A,dir:x,spread:C,spin:R,burst:{speed:(.9+.6*i())*t.spread,spin:Tl(i,El)}}}),d=(a?Ec(r,Math.max(...u.map(y=>y.spread))):Ec(r))*s,f=la.ecc*e.radius*i(),p=e.inner+d+f,_=e.outer-d-f,m={a:p+(_-p)*i(),e:f,incl:i()*C_,node:i()*ar,peri:i()*ar,dir:i()<P_?-1:1,off:i()},g={axis:Al(i),turns:Tl(i,El),off:i()},M=Math.floor(i()*997),T=o.map((y,A)=>({pos:y.pos,frag:y.frag,alive:n.ageStep===0||n.ageStep===1&&A<o.length-1,off:i()}));return{id:n.id,cls:n.cls,home:n.home,ageStep:n.ageStep,lines:n.lines,parts:r,scale:s,bound:d,cell:t.cell,scorch:R_[n.ageStep],hashOff:M,orbit:m,tumble:g,frags:u,outline:n.ageStep===0?"bright":"dim",outlineFrags:a?[gx(r)]:u.map(y=>y.id),lights:T}}function pm(n,e){const t=new Map;for(const o of e)t.set(o.home,[...t.get(o.home)??[],o]);const i=[],s=new Map;let r=0;for(const o of[...t.keys()].sort(Xh)){const a=t.get(o),l=Wh(n,o);if(!l){r+=a.length;continue}const c=N_(a).slice(0,A_);i.push(...c.map(h=>fm(h,l))),a.length>c.length&&s.set(o,a.length-c.length)}return{pieces:i,overflow:s,unplaced:r}}function qh(n,e){const t=ar*(n.dir*T_*e+n.off),i=n.a+n.e*Math.cos(t-n.peri),s=Math.cos(t)*i,r=Math.sin(t)*i,o=-r*Math.sin(n.incl),a=r*Math.cos(n.incl),l=Math.cos(n.node),c=Math.sin(n.node);return[s*l+a*c,o,-s*c+a*l]}const F_=(n,e)=>qh(n.orbit,Ln(e));function U_(n){if(n===null||n<0)return null;if(n>=fn.end)return{gone:!0};const e=n<fn.flash?1:n<fn.fade?1-(n-fn.flash)/(fn.fade-fn.flash):0,t=1-(1-n/fn.end)**2,i=n<fn.shrink?1:1-(n-fn.shrink)/(fn.end-fn.shrink);return{gone:!1,flash:e,burst:1.1*t,spin:.6*t,scale:Math.max(0,i)}}const O_=(n,e)=>n.alive&&((e*wd.perLoop+n.off)%1+1)%1<wd.duty;function k_(n,e,t=null){const i=qh(n.orbit,e),s=n.tumble.axis,r=ar*(n.tumble.turns*e+n.tumble.off),[o,a,l,c]=Pc(s,r);return n.frags.map(h=>{const u=h.spread+(t?t.burst*h.burst.speed:0),d=[(h.centre[0]+h.dir[0]*u)*n.scale,(h.centre[1]+h.dir[1]*u)*n.scale,(h.centre[2]+h.dir[2]*u)*n.scale],f=z_([o,a,l,c],d),p=ar*(h.spin.turns*e+h.spin.off+(t?t.spin*h.burst.spin:0));return{frag:h.id,centre:[i[0]+f[0],i[1]+f[1],i[2]+f[2]],tumble:[s,r],spin:[h.spin.axis,p],scale:t?t.scale:1}})}function Pc(n,e){const t=Math.sin(e/2);return[n[0]*t,n[1]*t,n[2]*t,Math.cos(e/2)]}function B_(n,e){const[t,i,s,r]=n,[o,a,l,c]=e;return[r*o+t*c+i*l-s*a,r*a-t*l+i*c+s*o,r*l+t*a-i*o+s*c,r*c-t*o-i*a-s*l]}function z_(n,e){const[t,i,s,r]=n,o=2*(i*e[2]-s*e[1]),a=2*(s*e[0]-t*e[2]),l=2*(t*e[1]-i*e[0]);return[e[0]+r*o+(i*l-s*a),e[1]+r*a+(s*o-t*l),e[2]+r*l+(t*a-i*o)]}const Ad={kind:"loading"},G_="copy it and run it in a terminal yourself: Commet never runs a command",Mr=(n,e,t)=>`${n} ${n===1?e:t}`,Yh=(n,e=80)=>n.name===null?"a detached worktree":kn(n.name,e)||"unnamed";function H_(n,e){const t=[["branch",Yh(n)+(n.remoteOnly?" (only on the remote)":"")],["kind",$a[n.cls]]];t.push(["age",`${Mr(n.ageDays,"day","days")} since its last commit, as of HEAD (${E_[vg(n.ageDays)]})`]),t.push(["last commit",`${n.lastCommit.short} ${kn(n.lastCommit.subject,120)}`],["committed",$n(n.lastCommit.date)]);const i=kn(n.creator.displayName,60)||"unnamed";t.push(["created by",n.creator.captain?`you (${i})`:n.creator.agent?`${i}, an agent`:i]);for(const r of n.sessions.slice(0,3))t.push(["agent session",`${r.model===null?"model unknown":kn(r.model,40)}, ${$n(r.startedAt)} to ${$n(r.endedAt)}`]);n.sessions.length>3&&t.push(["agent session",`and ${Mr(n.sessions.length-3,"more","more")}`]),t.push(["HEAD lacks",n.cls==="merged"?n.rebased?"nothing: rebased, then merged":"nothing: it is merged":`${Mr(n.aheadCount,"commit","commits")}, ${Mr(n.lines,"changed line","changed lines")}`]);const s=n.planets.map(r=>r==="star"?"the star (root files)":e(r)??"a body not on this map");return s.length>0&&t.push(["touches",s.join(", ")]),n.filesOutside>0&&t.push(["also",`${Mr(n.filesOutside,"path","paths")} not at HEAD`]),n.worktree&&t.push(["worktree",n.worktree.prunable?"checked out in a worktree whose folder is gone":`checked out in a worktree${n.worktree.locked?" (locked)":""}`]),t}function V_(n){const e=[];return n.cleanup!==null&&e.push({label:"clean up",command:n.cleanup}),n.inspect!==null&&e.push({label:"inspect first",command:n.inspect}),e}function $_(n){if(n.kind==="loading")return null;if(n.kind==="failed")return`debris detail unavailable: ${n.text}`;if(n.kind==="note")return n.text;const e=n.detail;return`showing ${$a[e.cls]} ${Yh(e,60)}${e.cleanup===null?", with no cleanup command":""}`}function W_(n,e,t){return n instanceof Error?{kind:"failed",text:n instanceof Mt?n.title:"something went wrong"}:n.ok?n.id!==e||n.head!==t?{kind:"failed",text:"the answer was for another piece or scan"}:{kind:"ready",detail:n}:n.error==="unknown-head"?{kind:"failed",text:"the repository was rescanned; the debris will follow the next update"}:{kind:"note",text:"the scan has no such piece any more"}}const Kt=(n,e,t)=>{const i=document.createElement(n);return e!==void 0&&(i.textContent=e),t!==void 0&&(i.className=t),i};class X_{root=Oe("debris-panel");section=null;at=null;onClose=()=>{};onCopy=()=>{};constructor(){this.root.addEventListener("keydown",e=>{e.key==="Escape"&&(e.preventDefault(),this.onClose())})}get open(){return!this.root.hidden}show(e,t=!0){const i=Kt("button","close");i.type="button",i.addEventListener("click",()=>this.onClose());const s=Kt("div",void 0,"top");s.append(Kt("h2",`debris: ${$a[e]}`),i),this.section=Kt("section",void 0,"detail");const r=this.root.contains(document.activeElement);this.root.replaceChildren(s,this.section),this.root.hidden=!1,(t||r)&&i.focus({preventScroll:!0})}showDetail(e,t){if(!this.section)return;if(e.kind==="loading"){this.section.replaceChildren(Kt("p","loading…","note"));return}if(e.kind!=="ready"){this.section.replaceChildren(Kt("p",e.text,"note"));return}const i=e.detail,s=Kt("dl");s.append(...H_(i,t).flatMap(([a,l])=>[Kt("dt",a),Kt("dd",l)]));const r=[s];i.warning!==null&&r.push(Kt("p",i.warning,"warning"));const o=V_(i);o.length===0&&r.push(Kt("p","no command is shown for it","note"));for(const a of o)r.push(this.commandRow(a.label,a.command));o.length>0&&r.push(Kt("p",G_,"note")),this.section.replaceChildren(...r)}commandRow(e,t){const i=Kt("div",void 0,"command"),s=Kt("code",t),r=Kt("button","copy");return r.type="button",r.setAttribute("aria-label",`copy the ${e} command`),r.addEventListener("click",()=>{const o=()=>{const l=document.createRange();l.selectNodeContents(s);const c=getSelection();c?.removeAllRanges(),c?.addRange(l),this.onCopy(e,"selected")},a=navigator.clipboard;if(!a){o();return}a.writeText(t).then(()=>{r.textContent="copied",this.onCopy(e,"copied")},o)}),i.append(Kt("span",e,"label"),s,r),i}get docked(){return this.at?.corner??null}size(){const e=this.root.getBoundingClientRect();return{w:e.width,h:e.height}}dock(e,t){const i=e==="top-left"?t:Dt.top;if(this.at?.corner===e&&this.at.top===i)return;const s=e.endsWith("left"),r=e.startsWith("bottom"),o=this.root.style;o.left=s?`${Dt.side}px`:"auto",o.right=s?"auto":`${Dt.side}px`,o.bottom=r?`${Dt.bottom}px`:"auto",o.top=r?"auto":`${i}px`,this.at={corner:e,top:i}}hide(){this.root.hidden=!0,this.root.replaceChildren(),this.section=null;for(const e of["left","right","top","bottom"])this.root.style[e]="";this.at=null}}const Rl={A:[".#.","#.#","###","#.#","#.#"],B:["##.","#.#","##.","#.#","##."],C:[".##","#..","#..","#..",".##"],D:["##.","#.#","#.#","#.#","##."],E:["###","#..","##.","#..","###"],F:["###","#..","##.","#..","#.."],G:[".##","#..","#.#","#.#",".##"],H:["#.#","#.#","###","#.#","#.#"],I:["###",".#.",".#.",".#.","###"],J:["..#","..#","..#","#.#",".#."],K:["#.#","#.#","##.","#.#","#.#"],L:["#..","#..","#..","#..","###"],M:["#...#","##.##","#.#.#","#...#","#...#"],N:["#..#","##.#","#.##","#..#","#..#"],O:[".#.","#.#","#.#","#.#",".#."],P:["##.","#.#","##.","#..","#.."],Q:[".#.","#.#","#.#","##.",".##"],R:["##.","#.#","##.","#.#","#.#"],S:[".##","#..",".#.","..#","##."],T:["###",".#.",".#.",".#.",".#."],U:["#.#","#.#","#.#","#.#","###"],V:["#.#","#.#","#.#","#.#",".#."],W:["#...#","#...#","#.#.#","##.##","#...#"],X:["#.#","#.#",".#.","#.#","#.#"],Y:["#.#","#.#",".#.",".#.",".#."],Z:["###","..#",".#.","#..","###"],a:["...",".##","#.#","#.#",".##","..."],b:["#..","##.","#.#","#.#","##.","..."],c:["...",".##","#..","#..",".##","..."],d:["..#",".##","#.#","#.#",".##","..."],e:["...",".#.","###","#..",".##","..."],f:["..#",".#.","###",".#.",".#.","..."],g:["...",".##","#.#",".##","..#","##."],h:["#..","##.","#.#","#.#","#.#","..."],i:["#",".","#","#","#","."],j:[".#","..",".#",".#",".#","#."],k:["#..","#.#","##.","##.","#.#","..."],l:["#.","#.","#.","#.",".#",".."],m:[".....","##.#.","#.#.#","#.#.#","#.#.#","....."],n:["...","##.","#.#","#.#","#.#","..."],o:["...",".#.","#.#","#.#",".#.","..."],p:["...","##.","#.#","#.#","##.","#.."],q:["...",".##","#.#","#.#",".##","..#"],r:["...","#.#","##.","#..","#..","..."],s:["...",".##","#..","..#","##.","..."],t:[".#.","###",".#.",".#.","..#","..."],u:["...","#.#","#.#","#.#",".##","..."],v:["...","#.#","#.#","#.#",".#.","..."],w:[".....","#...#","#.#.#","#.#.#",".#.#.","....."],x:["...","#.#",".#.",".#.","#.#","..."],y:["...","#.#","#.#",".##","..#","##."],z:["...","###",".#.","#..","###","..."],0:["###","#.#","#.#","#.#","###"],1:[".#.","##.",".#.",".#.","###"],2:["##.","..#",".#.","#..","###"],3:["##.","..#",".#.","..#","##."],4:["#.#","#.#","###","..#","..#"],5:["###","#..","##.","..#","##."],6:[".##","#..","###","#.#","###"],7:["###","..#",".#.",".#.",".#."],8:["###","#.#","###","#.#","###"],9:["###","#.#","###","..#","##."]," ":["..","..","..","..",".."],".":[".",".",".",".","#"],",":[".",".",".",".","#","#"],":":[".","#",".","#","."],";":[".","#",".",".","#","#"],"/":["..#","..#",".#.","#..","#.."],"\\":["#..","#..",".#.","..#","..#"],"-":["...","...","###","...","..."],_:["...","...","...","...","###"],"+":["...",".#.","###",".#.","..."],"=":["...","###","...","###","..."],"#":[".#.#.","#####",".#.#.","#####",".#.#."],"@":[".###.","#.#.#","#.###","#....",".###."],"·":[".",".","#",".","."],"…":[".....",".....",".....",".....","#.#.#"],"×":["...","#.#",".#.","#.#","..."],"%":["#.#","..#",".#.","#..","#.#"],"?":["##.","..#",".#.","...",".#."],"!":["#","#","#",".","#"],">":["#..",".#.","..#",".#.","#.."],"<":["..#",".#.","#..",".#.","..#"],"[":["##","#.","#.","#.","##"],"]":["##",".#",".#",".#","##"],"(":[".#","#.","#.","#.",".#"],")":["#.",".#",".#",".#","#."],"{":[".##",".#.","#..",".#.",".##"],"}":["##.",".#.","..#",".#.","##."],"'":["#","#",".",".","."],'"':["#.#","#.#","...","...","..."],"*":["...","#.#",".#.","#.#","..."],"&":[".#.","#.#",".#.","#.#",".##"],"~":["....",".#.#","#.#.","....","...."],$:[".##","##.",".#.",".##","##."],"^":[".#.","#.#","...","...","..."],"|":["#","#","#","#","#"],"`":["#.",".#","..","..",".."]},qa=6,Lc=1,q_="?";function mm(n){return Rl[n]??Rl[n.normalize("NFD").replace(/\p{M}/gu,"")]??Rl[q_]}const Yi=n=>Math.max(0,[...n].reduce((e,t)=>e+mm(t)[0].length+Lc,-Lc));function Y_(n){const e=[...n].map(mm),t=Yi(n),i=qa,s=new Uint8Array(t*i);let r=0;for(const o of e)o.forEach((a,l)=>{for(let c=0;c<a.length;c++)a[c]==="#"&&(s[l*t+r+c]=1)}),r+=o[0].length+Lc;return{w:t,h:i,bits:s}}const ht={space:xe.world.space,ink:xe.world.cloud[3],dim:xe.world.stars[1],accent:xe.accent.teal[3],added:xe.world.land[3],removed:xe.world.glow[1],rule:xe.world.stars[0]},K_=Math.ceil(fn.end*Ct),gm=(n,e)=>n.filter(t=>e<t.start+K_);function Z_(n,e,t,i,s){const r=new Set(t.map(h=>h.id)),o=new Set(pm(n,e).pieces.map(h=>h.id)),a=gm(i,s).filter(h=>!r.has(h.item.id)),l=new Set(a.map(h=>h.item.id)),c=e.filter(h=>o.has(h.id)&&!r.has(h.id)&&!l.has(h.id)).map(h=>({item:h,start:s}));return[...a,...c]}function J_(n,e,t){const i=pm(n,e),s=i.pieces.map(r=>({piece:r,sweep:null}));for(const r of t){const o=Wh(n,r.item.home);o&&s.push({piece:fm(r.item,o),sweep:r.start})}return{entries:s,plan:i}}const j_=.015,Q_=24,eM=8;class tM{items=[];head=null;sweeps=[];plan=null;selected=null;selectedName="";itemsFor(e){return e!==null&&e===this.head?this.items:[]}set(e,t,i,s,r,o){if(e&&s!==t)return!1;const a=e?this.itemsFor(s):[];return this.sweeps=e&&o?Z_(e.model,a,i,this.sweeps,r):[],this.items=i,this.head=s,e&&this.attach(e,s),this.selected!==null&&!i.some(l=>l.id===this.selected)&&this.deselect(),!0}attach(e,t){this.head!==t&&(this.sweeps=[]);const{entries:i,plan:s}=J_(e.model,this.itemsFor(t),this.sweeps);e.setDebris(i),this.plan=s}prepare(e,t,i){const s=e.model,r=gm(this.sweeps,i);return r.length!==this.sweeps.length&&(this.sweeps=r,this.attach(e,t)),e.debrisSelected=this.selected,e.model!==s}settle(e,t){this.sweeps.length!==0&&(this.sweeps=[],e&&t!==null&&this.attach(e,t))}deselect(){this.selected=null,this.selectedName=""}pickAt(e,t,i,s,r){const o=e.debris.spheres(e.model,s),a=o.flatMap((c,h)=>c?[h]:[]),l=er(t,i,a.map(c=>o[c]),r,j_);return l===null?null:e.debris.entries[a[l]].piece.id}labels(e,t,i,s,r,o){const a=[];if(this.selected!==null&&this.selectedName){const c=e.debris.entries.findIndex(d=>d.piece.id===this.selected&&d.sweep===null),h=c<0?null:e.debris.spheres(e.model,t)[c],u=h?Vt(i,h.centre):null;if(h&&u){const d=Pn(h.radius,u.depth,bt(i))*(r/2);a.push({text:this.selectedName,x:(u.x+1)/2*s,y:(1-u.y)/2*r+d+2*o,align:"centre",colour:ht.accent})}}const l=[...this.plan?.overflow??new Map].flatMap(([c,h])=>{const u=Wh(e.model,c),d=ws(e.model,c,t)?.centre;if(!u||!d)return[];const f=Vt(i,d);if(!f)return[];const p=Pn(u.outer,f.depth,bt(i))*(r/2),_=Pn(u.radius,f.depth,bt(i))*(r/2),m=(f.x+1)/2*s,g=(1-f.y)/2*r,M=`+${h} debris`,T=Yi(M)*o,y=m+_+4*o,A=y+T<=s-2*o?y:m-_-4*o-T;return 2*p/o<Q_||A<2*o||g<0||g>r?[]:[{depth:f.depth,label:{text:M,x:A,y:g-qa*o/2,align:"left",colour:ht.ink}}]});return l.sort((c,h)=>c.depth-h.depth),a.push(...l.slice(0,eM).map(c=>c.label)),a}}const Td=24;function nM(n,e,t,i,s){const r=ws(n,e.home,t);return r?[t,...Array.from({length:Td},(o,a)=>t+a*Js/Td)].flatMap(o=>{const a=F_(e,o),l=Vt(i,[r.centre[0]+a[0],r.centre[1]+a[1],r.centre[2]+a[2]]);if(!l)return[];const c=Pn(e.bound,l.depth,bt(i))*(s.h/2),h=s.x+(l.x+1)/2*s.w,u=s.y+(1-l.y)/2*s.h;return[{x:h-c,y:u-c,w:2*c,h:2*c}]}):[]}const Cl=n=>n.slice(0,7),iM=n=>{if(n.hidden)return null;const e=n.getBoundingClientRect();return e.width>0&&e.height>0?{x:e.left,y:e.top,w:e.width,h:e.height}:null},Rd=n=>n instanceof Mt?n.title:"something went wrong";class sM{constructor(e){this.host=e,this.panel.onClose=()=>{this.deselect(),e.release()},this.panel.onCopy=(t,i)=>e.announce(i==="copied"?`${t} command copied: run it in a terminal yourself`:`the browser can't copy here: the ${t} command is selected, copy it yourself`)}host;panel=new X_;line=Oe("debris-hud");data=null;gen=0;note="";detail=null;detailGen=0;async refresh(e){if(e===null)return;const t=++this.gen;this.dropDetail(),this.data&&this.data.head!==e&&(this.data=null,this.deselect());let i;try{i=await this.host.client.debris()}catch(l){i=l instanceof Error?l:new Error(String(l))}if(t!==this.gen)return;if(i instanceof Error)this.note=`update failed: ${Rd(i)}`,this.host.announce(`debris unavailable: ${Rd(i)}`);else if(i.head!==e)this.note=`update of ${Cl(i.head)} not applied: other scan`,this.host.announce(`debris not applied: it is of ${Cl(i.head)} but the layout of ${Cl(e)} (different scans); waiting for the next update`);else{if(this.note="",!this.host.view.setDebris(Np(i),e))return;this.data=i}const s=this.data?.head===e?this.data:null,r=this.host.view.debris.plan,o=[...r?.overflow.values()??[]].reduce((l,c)=>l+c,0);this.line.textContent=(s?Rv(s,o,r?.unplaced??0):"debris: none loaded")+(this.note?` (${this.note})`:"");const a=this.selected();a!==null?this.showDetail(a,!1):this.deselect(),this.host.redraw()}nameOf=e=>this.host.view.model?.planets.find(t=>t.dirId===e)?.path??null;showDetail(e,t){const i=this.data?.head;if(i===void 0)return;const s=this.detail;if(s&&s.id===e&&s.head===i&&s.state.kind!=="failed"){this.panel.showDetail(s.state,this.nameOf),t&&this.say(s.state,!0);return}this.loadDetail(e,i,t)}say(e,t){const i=$_(e);i!==null&&(t||e.kind==="failed")&&this.host.announce(i)}async loadDetail(e,t,i){const s=++this.detailGen;this.detail={id:e,head:t,state:Ad,gen:s},this.panel.showDetail(Ad,this.nameOf);let r;try{r=await this.host.client.debrisDetail(e,t)}catch(a){r=a instanceof Error?a:new Error(String(a))}if(s!==this.detailGen||this.host.view.debris.selected!==e||this.data?.head!==t){this.detail?.gen===s&&(this.detail=null);return}const o=W_(r,e,t);this.detail={id:e,head:t,state:o,gen:s},this.panel.showDetail(o,this.nameOf),this.host.view.debris.selectedName=o.kind==="ready"?Yh(o.detail,32):"",this.say(o,i),this.host.redraw()}pick(e,t,i,s){const r=this.host.view.pickDebrisAt(e,t,i,s),o=this.host.view.debrisPiece(r);if(r===null||!o)return!1;const a=this.host.view.debris;return a.selected=r,a.selectedName="",this.host.announce(`selected a piece of debris: ${$a[o.cls]}`),this.panel.show(o.cls),this.showDetail(r,!0),this.host.redraw(),!0}dock(e,t,i){if(!this.panel.open)return;const s=this.host.view,r=s.model,o=s.debrisPiece(s.debris.selected);if(!r||!o)return;const a=s.labels.canvas,l=a.getBoundingClientRect();if(l.width===0||l.height===0||a.height===0)return;const c=Math.round(l.top+s.infoEnd(i)*l.height/a.height+Dt.side),h={track:nM(r,o,e,t,{x:l.left,y:l.top,w:l.width,h:l.height}),panel:this.panel.size(),window:{w:innerWidth,h:innerHeight},topLeft:c,others:this.host.others().flatMap(u=>iM(u)??[])};this.panel.dock(Vh(h,this.panel.docked),c)}selected(){const e=this.host.view.debris.selected;return e!==null&&this.host.view.debrisPiece(e)?e:null}dropDetail(){this.detailGen++,this.detail=null}deselect(){this.dropDetail();const e=this.host.view.debris;if(e.selected===null&&!this.panel.open)return;e.deselect();const t=this.panel.open&&Oe("debris-panel").contains(document.activeElement);this.panel.hide(),t&&this.host.release(),this.host.redraw()}}const Cd={cell:3,gap:1,rows:12,upscale:2},xt=(n,e,t)=>{const i=document.createElement(n);return e!==void 0&&(i.textContent=e),t!==void 0&&(i.className=t),i};function rM(n,e){const{cell:t,gap:i,rows:s}=Cd,r=xt("canvas",void 0,"timeline");r.width=n.length*(t+i)-i,r.height=s+1;const o=globalThis.devicePixelRatio>0?globalThis.devicePixelRatio:1,a=Math.max(1,Math.round(Cd.upscale*o));r.style.width=`${r.width*a/o}px`,r.style.height=`${r.height*a/o}px`,r.setAttribute("role","img"),r.setAttribute("aria-label",e);const l=r.getContext("2d");return l&&(l.fillStyle=ht.space,l.fillRect(0,0,r.width,r.height),l.fillStyle=ht.rule,l.fillRect(0,s,r.width,1),l.fillStyle=ht.ink,jx(n,s).forEach((c,h)=>{c>0&&l.fillRect(h*(t+i),s-c,t,c)})),r}function oM(n){if(n.kind==="loading")return[xt("p","loading files…","note")];if(n.kind!=="ready")return[xt("p",n.text,"note")];const e=n.detail,t=[xt("h3","files edited")],i=Zx(e.files);for(const l of i){t.push(xt("p",l.folder,"folder"));const c=xt("ul");for(const h of l.files){const u=xt("li");u.append(xt("span",h.name,"name"),xt("span",h.edits,"n")),c.append(u)}t.push(c)}const s=Jx(e);s!==null&&t.push(xt("p",s,"note")),i.length===0&&s===null&&t.push(xt("p","no edits recorded","note"));const r=e_(e),o=xt("p",void 0,"axis");o.append(xt("span",$n(e.startedAt)),xt("span",$n(e.endedAt)));const a=xt("p",r,"note");return a.setAttribute("aria-hidden","true"),t.push(xt("h3","edits over time"),rM(e.buckets,r),o,a),t}class aM{root=Oe("drone-panel");section=null;at=null;onClose=()=>{};constructor(){this.root.addEventListener("keydown",e=>{e.key==="Escape"&&(e.preventDefault(),this.onClose())})}show(e,t,i=!0){const s=xt("h2","agent session"),r=xt("button","close");r.type="button",r.addEventListener("click",()=>this.onClose());const o=xt("div",void 0,"top");o.append(s,r);const a=xt("dl");for(const[c,h]of Xv(e,t))a.append(xt("dt",c),xt("dd",h));this.section=xt("section",void 0,"detail");const l=this.root.contains(document.activeElement);this.root.replaceChildren(o,a,this.section),this.root.hidden=!1,(i||l)&&r.focus({preventScroll:!0})}showDetail(e){this.section?.replaceChildren(...oM(e))}get docked(){return this.at?.corner??null}size(){const e=this.root.getBoundingClientRect();return{w:e.width,h:e.height}}dock(e,t){const i=e==="top-left"?t:Dt.top;if(this.at?.corner===e&&this.at.top===i)return;const s=e.endsWith("left"),r=e.startsWith("bottom"),o=this.root.style;o.left=s?`${Dt.side}px`:"auto",o.right=s?"auto":`${Dt.side}px`,o.bottom=r?`${Dt.bottom}px`:"auto",o.top=r?"auto":`${i}px`,this.at={corner:e,top:i}}hide(){this.root.hidden=!0,this.root.replaceChildren(),this.section=null;for(const e of["left","right","top","bottom"])this.root.style[e]="";this.at=null}}const Pl=n=>n.slice(0,7),lM=n=>{if(n.hidden)return null;const e=n.getBoundingClientRect();return e.width>0&&e.height>0?{x:e.left,y:e.top,w:e.width,h:e.height}:null},Ro=n=>n instanceof Mt?n.title:"something went wrong";class cM{constructor(e){this.host=e,this.panel.onClose=()=>{this.deselect(),e.release()}}host;panel=new aM;line=Oe("drones-hud");data=null;shown=[];gen=0;note="";detail=null;detailGen=0;async refresh(e){if(e===null)return;const t=++this.gen;this.dropDetail(),this.openAgentSession()&&this.panel.showDetail(_l),this.data&&this.data.head!==e&&(this.data=null,this.shown=[],this.deselect());let i;try{i=await this.host.client.drones()}catch(r){i=r instanceof Error?r:new Error(String(r))}if(t!==this.gen)return;const s=this.data?.head===e?this.data:null;i instanceof Error?(this.note=`update failed: ${Ro(i)}`,this.host.announce(`drones unavailable: ${Ro(i)}`),await this.apply(s,e,t)):i.head!==e?(this.note=`update of ${Pl(i.head)} not applied: other scan`,this.host.announce(`drones not applied: they are of ${Pl(i.head)} but the layout of ${Pl(e)} (different scans); waiting for the next update`),await this.apply(s,e,t)):(this.note="",await this.apply(i,e,t))}async apply(e,t,i){const s=this.host.view.model,r=s&&e?Bp(e,l=>l==="star"||s.planets.some(c=>c.dirId===l)):null;let o;try{o=await this.host.view.setDrones(r?r.shown.map(zp):[],t)}catch(l){if(i!==this.gen)return;this.host.announce(`drones not drawn: ${Ro(l)}`),this.openAgentSession()&&this.panel.showDetail({kind:"failed",text:`the drones could not be drawn (${Ro(l)}); this session's files will show after the next update`});return}if(!o||i!==this.gen)return;this.data=e,this.shown=r?r.shown:[],this.line.textContent=(r?Vv(r):"drones: none loaded")+(this.note?` (${this.note})`:"");const a=this.shown.find(l=>l.key===this.host.view.selectedDrone);a?this.showPanel(a,!1):this.deselect(),this.host.redraw()}showPanel(e,t=!0,i=t){const s=e.home==="star"||e.home===null?"the star":this.host.view.model?.planets.find(r=>r.dirId===e.home)?.path??"unknown";this.panel.show(e,s,t),this.showDetail(e,i)}showDetail(e,t){if(e.inferred){this.dropDetail(),this.panel.showDetail({kind:"note",text:Yx});return}const i=this.data?.head;if(i===void 0)return;const s=this.detail;if(s&&s.key===e.key&&s.head===i&&s.state.kind!=="failed"){this.panel.showDetail(s.state),t&&this.say(s.state,!0);return}this.loadDetail(e.key,i,t)}say(e,t){const i=Qx(e);i!==null&&(t||e.kind==="failed")&&this.host.announce(i)}async loadDetail(e,t,i){const s=++this.detailGen;this.detail={key:e,head:t,state:_l,gen:s},this.panel.showDetail(_l);let r;try{r=await this.host.client.droneDetail(e,t)}catch(a){r=a instanceof Error?a:new Error(String(a))}if(s!==this.detailGen||this.host.view.selectedDrone!==e||this.data?.head!==t){this.detail?.gen===s&&(this.detail=null);return}const o=t_(r,e,t);this.detail={key:e,head:t,state:o,gen:s},this.panel.showDetail(o),this.say(o,i)}pick(e,t,i,s){const r=this.host.view.pickDroneAt(e,t,i,s),o=r===null?void 0:this.shown.find(a=>a.key===r);return o?(this.host.view.selectedDrone=o.key,this.host.announce(`selected a ${o.tool} agent session`),this.showPanel(o),this.host.redraw(),!0):!1}dock(e,t,i){if(!this.panelOpen())return;const s=this.host.view,r=s.model,o=this.shown.find(u=>u.key===s.selectedDrone);if(!r||!o||o.home===null)return;const a=s.labels.canvas,l=a.getBoundingClientRect();if(l.width===0||l.height===0||a.height===0)return;const c=Math.round(l.top+s.infoEnd(i)*l.height/a.height+Dt.side),h={track:Wx(r,o.home,o.seed,e,t,{x:l.left,y:l.top,w:l.width,h:l.height}),panel:this.panel.size(),window:{w:innerWidth,h:innerHeight},topLeft:c,others:this.host.others().flatMap(u=>lM(u)??[])};this.panel.dock(Vh(h,this.panel.docked),c)}openAgentSession(){const e=this.shown.find(t=>t.key===this.host.view.selectedDrone);return e&&!e.inferred?e:void 0}dropDetail(){this.detailGen++,this.detail=null}deselect(){if(this.dropDetail(),this.host.view.selectedDrone===null&&!this.panelOpen())return;this.host.view.selectedDrone=null;const e=this.panelOpen()&&Oe("drone-panel").contains(document.activeElement);this.panel.hide(),e&&this.host.release(),this.host.redraw()}panelOpen(){return!Oe("drone-panel").hidden}}const hM=n=>Math.max(1,Math.floor(n/2)),Ic=n=>(qa+2)*n;function Co(n,e){const t=Yi(n.text)*e;return{x:(n.align==="centre"?n.x-t/2:n.x)-e,y:n.y-e,w:t+2*e,h:Ic(e)}}function uM(n,e){const t=n.getBoundingClientRect();if(t.width===0||t.height===0)return[];const i=n.width/t.width,s=n.height/t.height;return e.flatMap(r=>{const o=r.hidden?null:r.getBoundingClientRect();return o&&o.width>0&&o.height>0?[{x:(o.left-t.left)*i,y:(o.top-t.top)*s,w:o.width*i,h:o.height*s}]:[]})}function dM(n,e,t){const i=Y_(e.text);if(i.w===0)return;const s=i.w*t,r=Math.round(e.x),o=Math.round(e.y);n.fillStyle=ht.space,n.fillRect(r-t,o-t,s+2*t,(i.h+1)*t),n.fillStyle=e.colour;for(let a=0;a<i.h;a++){let l=-1;for(let c=0;c<=i.w;c++){const h=c<i.w&&i.bits[a*i.w+c]===1;h&&l<0&&(l=c),!h&&l>=0&&(n.fillRect(r+l*t,o+a*t,(c-l)*t,t),l=-1)}}}const fM=256;class pM{constructor(e){this.canvas=e;const t=e.getContext("2d",{alpha:!0});if(!t)throw new Error("2D canvas unavailable");this.ctx=t}canvas;ctx;cache=new Map;shown="";px=1;resize(e,t,i,s,r){this.canvas.width!==e&&(this.canvas.width=e),this.canvas.height!==t&&(this.canvas.height=t),this.canvas.style.width=i,this.canvas.style.height=s,this.px=hM(r),this.ctx.imageSmoothingEnabled=!1,this.shown=""}draw(e){const t=this.px,i=e.map(r=>{const o=Yi(r.text)*t;return{l:r,x:Math.round(r.align==="centre"?r.x-o/2:r.x)-t,y:Math.round(r.y)-t}}),s=`${t}
${i.map(({l:r,x:o,y:a})=>`${o},${a},${r.colour},${r.text}`).join(`
`)}`;if(s!==this.shown){this.shown=s,this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);for(const{l:r,x:o,y:a}of i){const l=`${t}|${r.colour}|${r.text}`;let c=this.cache.get(l);c||(this.cache.size>=fM&&this.cache.clear(),this.cache.set(l,c=vm(r.text,t,r.colour))),this.ctx.drawImage(c,o,a)}}}}function vm(n,e,t){const i=document.createElement("canvas");i.width=Math.max(1,(Yi(n)+2)*e),i.height=(qa+2)*e;const s=i.getContext("2d");return s&&dM(s,{text:n,x:e,y:e,colour:t},e),i}function co(n,e,t,i){const s=vm(n,e,i);return s.style.width=`${s.width/t}px`,s.style.height=`${s.height/t}px`,s.setAttribute("aria-hidden","true"),s}const mM=100;function gM(n,e,t){let i=0,s=null,r=0,o=!1;const a=c=>{if(i=0,o)return;const h=s===null?0:Math.min(mM,Math.max(0,c-s));s=c,t()&&(r+=h),n({frame:Math.floor(r*Ct/1e3),dtMs:h}),e()?i=requestAnimationFrame(a):s=null},l=()=>{!i&&!o&&(i=requestAnimationFrame(a))};return l(),{wake:l,stop:()=>{o=!0,i&&cancelAnimationFrame(i)}}}const Kh=(n,e)=>e<=0?0:Math.floor(n*100/e),ni=(n,e,t=`${e}s`)=>`${n} ${n===1?e:t}`,xm=n=>n>0?` (+${n} not drawn)`:"";function vM(n){const t=n.counts.markersPerKlocMilli/1e3;return`${n.band}: ${Number.isInteger(t)?t:t.toFixed(1)} debt markers per 1k lines`}const Zh=n=>n?`uncharted: ${n.fogged} of ${ni(n.total,"file")}; ${n.haze} misted (read), ${n.clear} clear (understood)`:"uncharted: unknown, so every file is drawn uncharted",xM=n=>n?`mastery: ${Kh(n.clear,n.total)}% (${n.clear} of ${ni(n.total,"file")} understood)`:"mastery: unknown, so every file is drawn uncharted";function _m(n,e=null){const t=n.counts,i=[n.path,`${ni(t.loc,"line")}`,vM(n)];t.debtUnknownFiles>0&&i.push(`debt unknown in ${ni(t.debtUnknownFiles,"file")}`),i.push(t.qodoUnknown||t.qodoOpen===null?"qodo findings unknown":ni(t.qodoOpen,"open qodo finding")),i.push(`${ni(t.moons,"test moon")}${xm(t.moonOverflow)}`),i.push(`${ni(t.settlements,"file")} on the surface${t.surfaceOverflow>0?` (+${t.surfaceOverflow} unplaced)`:""}`);const s=e?Hh(e,n.dirId):null;return i.push(xM(s),Zh(s)),i}function _M(n,e=null){const t=[n.planets.length===0?"no planets yet: just the star":ni(n.planets.length,"planet")],i=n.star.moonlets.length;return(i>0||n.star.moonletOverflow>0)&&t.push(`${ni(i,"moonlet")} (root files, unmatched tests)${xm(n.star.moonletOverflow)}`),n.star.testData>0&&t.push(`${ni(n.star.testData,"test data file")} (ride with the tests, not drawn)`),t.push(Zh(Nx(e))),t}const Mm=(n,e)=>n?.spots.find(t=>t.planet===(e??-1)),ym=(n,e)=>Mm(n,e)?.notes??[];function MM(n,e){return!e||e.spots.length===0?null:`beacons on ${e.spots.map(t=>`${t.planet<0?"the star":n.planets[t.planet]?.path??"a planet"} (${t.notes.length})`).join(", ")}`}function yM(n,e,t=null,i=null){const s=n.planets.map(a=>a.path),r=MM(n,i),o=ym(i,e);return[...Dc(n,e,t,i),...r?[r]:[],...o.length?[`beacon notes, newest first: ${o.join("; ")}`]:[],...s.length?[`planets: ${s.join(", ")}`]:[]].join(". ")}const Dc=(n,e,t=null,i=null)=>{const s=e===null?void 0:n.planets[e],r=s?_m(s,t):_M(n,t),o=i&&(s?Ju(Mm(i,e)?.notes.length??0,0):Ju(i.spots.reduce((a,l)=>a+l.notes.length,0),i.unplaced));return o&&r.push(o),r},SM="drag: look · wasd: fly · r f: up down · [ ]: planets · esc: free flight",bM=(n,e)=>n<e?-1:n>e?1:0,tr=n=>{const e=n.lastIndexOf("/");return e<0?"":n.slice(0,e)};function wM(n,e){const t=new Map,i=new Map,s=new Set(e.star.moonlets.map(h=>h.fileId)),r=new Map,o=new Map,a=new Map;for(const h of e.planets){r.set(h.path,h.dirId),a.set(h.dirId,h.surface.settlements.length+h.surface.overflow+h.moons.length+h.moonOverflow);for(const u of h.surface.settlements)t.set(u.fileId,{planet:h.dirId,cell:u.cell});for(const u of h.moons)i.set(u.fileId,h.dirId);for(const u of h.surface.continents)u.dirId!==h.dirId&&o.set(u.dirId,{planet:h.dirId,cell:u.seedCell})}const l=new Map(n.dirs.map(h=>[h.path,h.id])),c=h=>{for(let u=h;u!=="";u=tr(u)){const d=r.get(u);if(d)return d}return null};return{file(h,u){const d=t.get(h);if(d)return{kind:"settlement",planet:d.planet,cell:d.cell};const f=i.get(h);if(f)return{kind:"moon",planet:f};if(s.has(h))return{kind:"moonlet"};const p=c(tr(u));return p?{kind:"unplaced",planet:p}:{kind:"star"}},dir(h){const u=c(h);if(!u)return{kind:"star"};for(let d=h;r.get(d)!==u;d=tr(d)){const f=o.get(l.get(d)??"");if(f?.planet===u)return{kind:"continent",planet:u,cell:f.cell}}return{kind:"planet",planet:u}},planet:h=>{const u=r.get(h);return u?{id:u,files:a.get(u)}:null}}}function Sm(n){n.children.sort((e,t)=>e.kind===t.kind?bM(e.name,t.name):e.kind==="dir"?-1:1);for(const e of n.children)e.kind==="dir"&&Sm(e)}function Pd(n,e){const t=wM(n,e),i={kind:"dir",path:"",name:"",place:{kind:"star"},planet:null,children:[]},s=new Map([["",i]]),r=o=>{let a=s.get(o);if(a)return a;const l=r(tr(o));return a={kind:"dir",path:o,name:o.slice(o.lastIndexOf("/")+1),place:t.dir(o),planet:t.planet(o),children:[]},l.children.push(a),s.set(o,a),a};for(const o of n.files)r(tr(o.path)).children.push({kind:"file",id:o.id,path:o.path,name:o.path.slice(o.path.lastIndexOf("/")+1),place:t.file(o.id,o.path)});return Sm(i),i}const EM=["clear","haze","fogged"],Ld=n=>EM[n];function AM(n,e){const t=Ra(e),i=new Map,s=a=>{const l={fogged:0,haze:0,clear:0,total:0};for(const c of a.children){if(c.kind==="file"){l[Ld(t(c.id))]++,l.total++;continue}const h=s(c);l.fogged+=h.fogged,l.haze+=h.haze,l.clear+=h.clear,l.total+=h.total}return i.set(a,l),l},r=s(n);return{level:a=>Ld(t(a.id)),dir:a=>a.planet===null?i.get(a)??{fogged:0,haze:0,clear:0,total:0}:Hh(e,a.planet.id)??{fogged:a.planet.files,haze:0,clear:0,total:a.planet.files},all:r}}const Id=200;function TM(n,e,t=new Map){const i=[],s=(r,o,a)=>{const l=r.children.length,c=Math.min(l,t.get(r.path)??Id);for(let u=0;u<c;u++){const d=r.children[u];i.push({node:d,level:o,setsize:l,posinset:u+1,parent:a}),d.kind==="dir"&&e.has(d.path)&&s(d,o+1,i.length-1)}const h=l-c;h>0&&i.push({node:{kind:"more",path:`${r.path}/`,name:`${h} more`,dir:r,hidden:h,next:Math.min(h,Id)},level:o,setsize:l,posinset:c+1,parent:a})};return s(n,1,-1),i}const RM=(n,e)=>`${n} ${e}${n===1?"":"s"}`,CM={fogged:"fogged",haze:"misted",clear:"clear"},PM={fogged:"fogged",haze:"misted (read)",clear:"clear (understood)"};function LM(n){const e=[n.haze>0?`${n.haze} misted`:"",n.fogged>0?`${n.fogged} fogged`:""].filter(Boolean);return[`${Kh(n.clear,n.total)}%`,...e].join(" · ")}function IM(n,e){return n.kind==="more"?`show ${n.next}`:n.kind==="file"?CM[e.level(n)]:LM(e.dir(n))}function bm(n,e){if(n.kind==="file")return PM[e.level(n)];const t=e.dir(n);return`mastery ${Kh(t.clear,t.total)}%, ${t.clear} of ${RM(t.total,"file")} clear (understood), ${t.haze} misted (read), ${t.fogged} fogged${n.planet===null?"":", counted as its planet"}`}function DM(n,e){return n.kind==="more"?`${n.hidden} more not shown, open to show ${n.next}`:`${n.name}, ${n.kind==="dir"?"folder":"file"}, ${bm(n,e)}`}function NM(n,e){const t=i=>e.planets.find(s=>s.dirId===i)?.path??"a planet";switch(n.kind){case"settlement":return`a settlement on the planet ${t(n.planet)}`;case"moon":return`a test moon of the planet ${t(n.planet)}`;case"unplaced":return`not drawn on the map, so showing its folder's planet, ${t(n.planet)}`;case"planet":return`the planet ${t(n.planet)}`;case"continent":return`a continent of the planet ${t(n.planet)}`;case"moonlet":return"a moonlet of the star";case"star":return"no planet of its own, so showing the star"}}const FM=(n,e,t)=>`focused ${n.path}${n.kind==="dir"?"/":""}: ${NM(n.place,t)}; ${bm(n,e)}`,UM=n=>n instanceof Mt?n.title:"something went wrong",Dd=n=>n.slice(0,7),Dn=(n,e,t)=>{const i=document.createElement(n);return e!==void 0&&(i.textContent=e),t!==void 0&&(i.className=t),i};class OM{constructor(e){this.host=e,this.toggle.type="button",this.toggle.setAttribute("aria-controls","tree"),this.toggle.setAttribute("aria-expanded","false"),this.toggle.replaceChildren(this.toggleName),this.toggle.addEventListener("click",()=>this.isOpen?this.close(!1):this.open()),this.closeButton.type="button",this.closeButton.addEventListener("click",()=>this.close(!0));const t=Dn("div",void 0,"top");t.append(Dn("h2","files"),this.closeButton),this.list.setAttribute("role","tree"),this.list.setAttribute("aria-label","folders and files, with their fog"),this.list.addEventListener("keydown",i=>this.key(i)),this.root.addEventListener("keydown",i=>{i.key==="Escape"&&(i.preventDefault(),this.close(!0))}),this.root.replaceChildren(t,this.note,this.list)}host;root=Oe("tree");toggle=Oe("tree-toggle");toggleName=Dn("span","directory view","sr");closeButton=Dn("button","close");note=Dn("p","","note");list=Dn("div",void 0,"rows");layout=null;fog=null;source=null;tree=null;rows=[];rowEls=[];expanded=new Set;shown=new Map;activePath=null;loadNote="";gen=0;enterRows=!1;get isOpen(){return!this.root.hidden}scale(e,t){const i=co("files",e,t,ht.ink);i.className="bitmap",this.toggle.replaceChildren(i,this.toggleName)}setLayout(e){this.layout=e,this.source&&this.source.head!==e.source.head&&(this.source=null),this.tree=this.source?Pd(this.source,e):null,this.isOpen&&(this.render(),this.load())}setFog(e){this.fog=e,this.render()}open(){this.root.hidden=!1,this.toggle.setAttribute("aria-expanded","true"),this.render(),this.load();const e=this.rowEls[this.activeIndex()];this.enterRows=!e,(e??this.closeButton).focus({preventScroll:!0})}close(e){this.root.hidden=!0,this.toggle.setAttribute("aria-expanded","false"),e&&this.host.release()}async load(){const e=this.layout;if(!e||!this.isOpen||this.source?.head===e.source.head)return;const t=++this.gen,i=()=>t!==this.gen||this.layout!==e;this.loadNote="loading the file list…",this.render();let s;try{s=await this.host.client.files()}catch(r){if(i())return;this.loadNote=`file list unavailable: ${UM(r)}`,this.host.announce(this.loadNote),this.render();return}if(!i()){if(s.head!==e.source.head){this.loadNote=`file list not shown: it is of ${Dd(s.head)} but the map of ${Dd(e.source.head)} (different scans); waiting for the next update`,this.host.announce(this.loadNote),this.render();return}this.loadNote="",this.source=s,this.tree=Pd(s,e),this.render()}}rowFog(e){return AM(e,this.fog&&this.fog.head===this.source?.head?this.fog:null)}activeIndex(){for(let e=this.activePath;e!==null&&e!=="";e=tr(e)){const t=this.rows.findIndex(i=>i.node.path===e);if(t>=0)return t}return 0}noteText(e){if(this.loadNote)return this.loadNote;if(!this.layout)return"waiting for the map…";if(!e)return"";const t=this.fog!==null&&this.fog.head===this.source?.head;return Zh(t?e.all:null)}render(){if(!this.isOpen)return;const e=this.tree,t=e?this.rowFog(e):null;this.note.textContent=this.noteText(t);const i=this.rowEls.some(o=>o===document.activeElement)||this.enterRows&&document.activeElement===this.closeButton;this.rows=e?TM(e,this.expanded,this.shown):[];const s=this.activeIndex();if(this.activePath=this.rows[s]?.node.path??this.activePath,this.rowEls=t?this.rows.map((o,a)=>this.rowEl(o,a,a===s,t)):[],this.list.replaceChildren(...this.rowEls),this.rows.length===0&&e&&this.list.append(Dn("p","no files","note")),this.rowEls.length>0&&(this.enterRows=!1),!i)return;const r=this.rowEls[s];r||(this.enterRows=!0),(r??this.closeButton).focus({preventScroll:!0})}rowEl(e,t,i,s){const r=e.node,o=r.kind==="dir"&&this.expanded.has(r.path),a=Dn("div",void 0,r.kind==="file"?`row file ${s.level(r)}`:`row ${r.kind}`);a.setAttribute("role","treeitem"),a.setAttribute("aria-level",String(e.level)),a.setAttribute("aria-setsize",String(e.setsize)),a.setAttribute("aria-posinset",String(e.posinset)),a.setAttribute("aria-label",DM(r,s)),r.kind==="dir"&&a.setAttribute("aria-expanded",String(o)),i&&a.setAttribute("aria-selected","true"),a.tabIndex=i?0:-1,a.style.paddingLeft=`${(e.level-1)*2}ch`;const l=Dn("span",r.kind==="dir"?o?"▾":"▸":" ","twisty");l.setAttribute("aria-hidden","true");const c=Dn("span",r.kind==="dir"?`${r.name}/`:r.name,"name"),h=Dn("span",IM(r,s),"tag");for(const u of[c,h])u.setAttribute("aria-hidden","true");return a.append(l,c,h),r.kind==="dir"&&l.addEventListener("click",u=>{u.stopPropagation(),this.moveTo(t,!1),this.setExpanded(r.path,!o)}),a.addEventListener("click",()=>this.openRow(t)),a.addEventListener("focus",()=>this.moveTo(t,!1)),a}moveTo(e,t){const i=this.rowEls[e],s=this.rows[e];if(!i||!s)return;const r=this.rowEls[this.activeIndex()];r&&r!==i&&(r.tabIndex=-1,r.removeAttribute("aria-selected")),this.activePath=s.node.path,i.tabIndex=0,i.setAttribute("aria-selected","true"),t&&i.focus()}setExpanded(e,t){t?this.expanded.add(e):this.expanded.delete(e),this.render()}openRow(e){const t=this.rows[e],i=this.tree,s=this.layout;if(!t||!i||!s)return;this.moveTo(e,!1);const r=t.node;if(r.kind==="more"){this.showMore(r);return}const o=FM(r,this.rowFog(i),s);r.kind==="dir"&&!this.expanded.has(r.path)&&this.setExpanded(r.path,!0),this.host.open(r.place,o)}showMore(e){const t=e.dir.children.length-e.hidden;this.shown.set(e.dir.path,t+e.next),this.activePath=e.dir.children[t].path,this.render()}key(e){if(e.altKey||e.ctrlKey||e.metaKey)return;const t=this.activeIndex(),i=this.rows[t];if(!i)return;const s=i.node;switch(e.key){case"ArrowDown":this.moveTo(Math.min(t+1,this.rows.length-1),!0);break;case"ArrowUp":this.moveTo(Math.max(t-1,0),!0);break;case"Home":this.moveTo(0,!0);break;case"End":this.moveTo(this.rows.length-1,!0);break;case"ArrowRight":s.kind==="dir"&&!this.expanded.has(s.path)?this.setExpanded(s.path,!0):this.rows[t+1]?.parent===t&&this.moveTo(t+1,!0);break;case"ArrowLeft":s.kind==="dir"&&this.expanded.has(s.path)?this.setExpanded(s.path,!1):i.parent>=0&&this.moveTo(i.parent,!0);break;case"Enter":this.openRow(t);break;default:return}e.preventDefault()}}const Nd={KeyW:"forward",ArrowUp:"forward",KeyS:"back",ArrowDown:"back",KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",KeyR:"up",KeyF:"down"},kM=4;class BM{constructor(e,t){this.el=e,this.h=t,e.addEventListener("pointerdown",s=>{s.button===0&&(e.focus({preventScroll:!0}),e.setPointerCapture(s.pointerId),this.press={id:s.pointerId,x:s.clientX,y:s.clientY,moved:0})}),e.addEventListener("pointermove",s=>{!this.press||s.pointerId!==this.press.id||(this.drag[0]+=s.movementX,this.drag[1]+=s.movementY,this.press.moved+=Math.abs(s.movementX)+Math.abs(s.movementY),t.wake())});const i=(s,r)=>{if(!this.press||s.pointerId!==this.press.id)return;const o=r&&this.press.moved<kM;if(this.press=null,r||(this.drag=[0,0]),o){const a=e.getBoundingClientRect();t.click(s.clientX-a.left,s.clientY-a.top)}t.wake()};e.addEventListener("pointerup",s=>i(s,!0)),e.addEventListener("pointercancel",s=>i(s,!1)),e.addEventListener("wheel",s=>{s.preventDefault(),this.wheel+=s.deltaMode===1?s.deltaY*16:s.deltaY,t.wake()},{passive:!1}),e.addEventListener("keydown",s=>{if(s.altKey||s.ctrlKey||s.metaKey)return;const r=Nd[s.code];if(r){this.keys.add(r),s.preventDefault(),t.wake();return}if(s.key==="]"||s.key==="n")t.cycle(1),s.preventDefault();else if(s.key==="["||s.key==="p")t.cycle(-1),s.preventDefault();else if(s.key==="Escape")t.release(),s.preventDefault();else if(s.key==="Home"||s.key==="h")t.home(),s.preventDefault();else return;t.wake()}),e.addEventListener("keyup",s=>{const r=Nd[s.code];r&&this.keys.delete(r)}),e.addEventListener("blur",()=>this.keys.clear())}el;h;drag=[0,0];wheel=0;keys=new Set;press=null;busy(){return this.keys.size>0||this.press!==null}take(){const e={drag:this.drag,wheel:this.wheel,keys:new Set(this.keys)};return this.drag=[0,0],this.wheel=0,e}}const is=n=>n.slice(0,7);function zM(n,e){return n.baseline!==null?"set":e?null:!n.charted&&n.files.some(t=>t.state==="fogged")?"offer":null}function Ll(n,e,t=!1){const i=e.files.find(r=>r.fileId===n.fileId);return!i||(i.state==="fogged"?i.since:null)!==n.since&&!(t&&i.state!=="fogged")?"stale":e.head===n.at?"current":"newer"}const GM=n=>n.since!==null&&!n.truncated&&n.sections.length>0&&n.sections.every(e=>!e.binary&&e.hunks.length>0),HM=n=>`'${n.replace(/'/g,"'\\''")}'`;function VM(n){if(n.base===null)return null;const e=[...new Set(n.sections.flatMap(t=>t.oldPath?[t.path,t.oldPath]:[t.path]))];return`git --literal-pathspecs diff -M ${n.base} ${n.at} -- ${e.map(HM).join(" ")}`}function $M(n){const e=[];n.since!==null&&n.sections.length===0&&e.push("git shows no text change for this file in the range. It's fogged because its history couldn't be followed for certain.");for(const t of n.sections)t.binary?e.push(`${t.path} is binary: Commet can't show its change. Check it elsewhere before you chart it.`):t.status==="mode"&&e.push(`${t.path}: only its mode changed.`);return n.truncated&&e.push(`This diff is too long to show in full: the first ${n.shownLines} lines are here. Chart covers the whole change, not only what's shown.`),e}const WM=n=>n.startsWith("+")?"add":n.startsWith("-")?"del":n.startsWith(" ")?"ctx":"meta";function XM(n){return n.status==="renamed"?`renamed ${n.oldPath??"?"} → ${n.path}`:`${n.status} ${n.path}`}const qM=n=>[n.head,n.baseline??"",String(n.charted),n.files.map(e=>`${e.fileId}:${e.state}:${e.since??""}:${e.reasons.join("+")}`).join(","),n.planets.map(e=>`${e.dirId}:${e.fogged}/${e.haze}/${e.clear}/${e.total}`).join(","),`${n.star.fogged}/${n.star.haze}/${n.star.clear}/${n.star.total}`].join("|"),Fd="the star: root files and unmatched tests",Po=200,Is=n=>n instanceof Mt?n.title:"something went wrong";class YM{constructor(e){this.host=e,this.root.addEventListener("keydown",t=>{t.key==="Escape"&&(t.preventDefault(),this.open?this.back():this.close())})}host;root=Oe("panel");px=2;dpr=1;fog=null;fogSeen="";home={id:null,name:Fd};files=[];shown=Po;listStale=!1;open=null;note="";busy=!1;dismissed=!1;closed=!1;unavailable=!1;listGen=0;diffGen=0;told=null;seenWrite=null;scale(e,t){e===this.px&&t===this.dpr||(this.px=e,this.dpr=t,this.render())}setFog(e){const t=e===null?"":qM(e);e!==null&&this.fog!==null&&t===this.fogSeen||(this.fog=e,this.fogSeen=t,this.unavailable=e===null,e===null&&(this.open=null,this.diffGen++),this.open&&e&&Ll(this.open.view,e,this.open.seen)==="stale"&&(this.note="This file's unseen range changed, so this diff is out of date. Reload it to chart."),this.open?this.listStale=!0:this.loadList(),this.render())}select(e,t){const i=e===null?Fd:t??e;if(e===this.home.id&&!this.closed){i!==this.home.name&&(this.home={id:e,name:i},this.render());return}this.home={id:e,name:i},this.open=null,this.diffGen++,this.closed=!1,this.note="",this.files=[],this.shown=Po,this.loadList(),this.render()}close(){this.closed=!0,this.render(),this.host.release()}back(){this.open=null,this.note="",this.diffGen++,this.listStale&&this.loadList(),this.render()}async refetchFog(){try{const e=this.host.fogTicket(),t=await this.host.client.fog();return this.host.applyFog(t,e),t}catch(e){return this.note=Is(e),this.render(),null}}async loadList(e=!0){const t=this.fog;if(!t||this.closed)return;this.listStale=!1;const i=++this.listGen;try{const s=await this.host.client.unseen(this.home.id,t.head);if(i!==this.listGen)return;if(s.ok)this.files=s.files;else if(s.head!==void 0){e&&await this.refetchFog();return}else this.files=[],this.note="This planet is no longer in the layout."}catch(s){i===this.listGen&&(this.note=Is(s))}this.open||this.render()}async openDiff(e,t=!0){const i=this.fog;if(!i)return;const s=++this.diffGen;this.note=`loading the diff of ${e.path}…`,this.render();try{const r=await this.host.client.diff(e.fileId,i.head);if(s!==this.diffGen)return;if(r.ok){const o={file:e,view:r,pre:this.lines(r,e.path),log:this.logField(),seen:!1};this.open=o,this.note="",this.render("chart"),this.host.announce(`showing the unseen diff of ${e.path}`),GM(r)&&this.markSeen(o);return}if(r.head!==void 0)return this.note="The repository moved on; reloading.",await this.refetchFog()&&t&&s===this.diffGen?this.openDiff(e,!1):void 0;this.note=`${e.path} is no longer in the repository at this head.`}catch(r){s===this.diffGen&&(this.note=Is(r))}this.render()}async write(e,t,i=()=>{}){if(this.busy)return"failed";this.busy=!0,this.root.setAttribute("aria-busy","true");try{const s=this.host.fogTicket(),r=await this.host.client.chart(e);if(r.ok)return this.note="",i(),this.host.applyFog(r.fog,s)||await this.refetchFog(),this.host.announce(t),"ok";if(r.head!==void 0)return this.note="Nothing was charted: the repository moved past the head you were looking at. The view reloaded; look again.",await this.refetchFog(),"unknown-head";this.note=`Nothing was charted: ${r.error}.`}catch(s){this.note=`Nothing was charted: ${Is(s)}`}finally{this.busy=!1,this.root.setAttribute("aria-busy","false")}return"failed"}markSeen(e){e.seen=!0;const t=s=>{e.seen=!1,this.open===e&&(this.note=`Opening it didn't mark ${e.file.path} seen: ${s}. Chart still can.`,this.render())},i=(async()=>{try{const s=this.host.fogTicket(),r=await this.host.client.chart({kind:"chart",fileId:e.view.fileId,at:e.view.at});if(r.ok){this.host.applyFog(r.fog,s)||await this.refetchFog();return}r.head!==void 0?(e.seen=!1,await this.refetchFog()):t(r.error)}catch(s){t(Is(s))}})();this.seenWrite=i,i.finally(()=>{this.seenWrite===i&&(this.seenWrite=null)})}async chart(){const e=this.open;if(!e||!this.fog||(this.seenWrite&&await this.seenWrite,!this.fog||Ll(e.view,this.fog,e.seen)==="stale"))return;const t=Lg(e.log.value),i=t===""?null:Ih(t);if(i){this.note=`Nothing was charted: ${i}.`,this.render("note");return}let s=!1;const r=()=>{this.open===e&&(this.open=null,s=!0)},o=await this.write({kind:"chart",fileId:e.view.fileId,at:e.view.at},`charted ${e.file.path}`,()=>{r(),this.files=this.files.filter(a=>a.fileId!==e.view.fileId)});o==="unknown-head"&&r(),o==="ok"&&this.loadList(),this.render(s?"list":void 0),o==="ok"&&t!==""&&await this.leaveBeacon(e,t)}async leaveBeacon(e,t){const i=this.diffGen,s=this.host.beaconTicket();let r;try{const o=await this.host.client.beacon({fileId:e.view.fileId,at:e.view.at,text:t});if(o.ok){this.host.applyBeacons(o.beacons,s),this.host.announce(`charted ${e.file.path} and left a beacon: ${t}`);return}r=`Charted, but the beacon was not left: ${o.head!==void 0?"the repository moved on":o.error}.`}catch(o){r=`Charted, but the beacon was not left: ${Is(o)}`}this.host.announce(r),i===this.diffGen&&(this.note=r,this.render())}logField(){const e=document.createElement("input");return e.type="text",e.dataset.key="note",e.autocomplete="off",e.placeholder="what did you learn? (optional)",e.setAttribute("aria-label",`Captain's log: an optional one-line note on what you learned, at most ${Mc} characters, shown as a beacon on the planet when you chart`),e.addEventListener("keydown",t=>{t.key!=="Enter"||t.isComposing||t.keyCode===229||(t.preventDefault(),this.chart())}),e}bitmap(e,t=ht.ink){return co(e,this.px,this.dpr,t)}labelled(e,t,i,s=ht.ink){const r=document.createElement("span");return r.className="sr",r.textContent=i,e.append(this.bitmap(t,s),r),e}button(e,t,i,s,r=!1){const o=this.labelled(document.createElement("button"),t,i,r?ht.dim:ht.ink);return o.type="button",o.dataset.key=e,o.disabled=r,o.addEventListener("click",s),o}heading(e,t){return this.labelled(document.createElement(t),e,e)}text(e,t="note"){const i=document.createElement("p");return i.className=t,i.textContent=e,i}baselineBox(e){const t=zM(e,this.dismissed);if(t===null)return null;const i=document.createElement("div");i.className="baseline";const s=is(e.head);if(t==="offer")i.append(this.text(`Nothing is charted yet, so everything agents, teammates or unknown authors changed is fogged. You can chart everything up to ${s} as your baseline, and undo it later.`),this.button("baseline",`chart everything up to ${s} as my baseline`,`Chart everything up to ${s} as my baseline`,()=>{this.write({kind:"baseline",at:e.head},`baseline set at ${s}`).then(()=>this.render("undo"))}),this.button("dismiss","not now","Not now: keep everything fogged",()=>{this.dismissed=!0,this.render()}));else{const r=is(e.baseline);i.append(this.bitmap(`baseline at ${r}`,ht.dim),this.button("undo","undo baseline",`Undo the baseline at ${r}`,()=>{this.write({kind:"baseline-undo",at:e.head},"baseline undone").then(()=>this.render("baseline"))}))}return i}listBox(){const e=document.createElement("div"),t=this.files.length;e.append(this.bitmap(t===0?"nothing unseen here":`${t} unseen ${t===1?"file":"files"}`,ht.dim));const i=document.createElement("ul");for(const r of this.files.slice(0,this.shown)){const o=document.createElement("li");o.append(this.button(`file:${r.fileId}`,r.path,`${r.path}, unseen since ${is(r.since)}: ${r.reasons.join(", ")}. Show its diff.`,()=>{this.openDiff(r)}),this.text(r.reasons.join(" · "),"note dim")),i.append(o)}e.append(i);const s=t-this.shown;return s>0&&e.append(this.button("more",`show ${Math.min(s,Po)} more (${s} not listed)`,`Show more unseen files: ${s} not listed yet`,()=>{this.shown+=Po,this.render("more")})),e}lines(e,t){const i=document.createElement("pre");i.className="diff",i.tabIndex=0,i.setAttribute("aria-label",`unseen diff of ${t}`);const s=(r,o)=>{const a=document.createElement("span");a.className=o,a.textContent=`${r}
`,i.append(a)};for(const r of e.sections){s(XM(r),"sec");for(const o of r.hunks){s(o.header,"meta");for(const a of o.lines)s(a,WM(a))}}return i}diffBox(e,t){const i=e.view,s=document.createElement("div");s.className="review";const r=Ll(i,t,e.seen);s.append(this.heading(e.file.path,"h3")),s.append(this.text(i.since===null?"Nothing here is unseen any more.":`Unseen since ${is(i.since)}, shown up to ${is(i.at)}.`,"note dim"));const o=t.files.find(h=>h.fileId===i.fileId)?.state;e.seen&&o==="haze"&&s.append(this.text("Read: opening this diff charted it, so it is misted now (read, not yet understood).","note dim"));for(const h of $M(i))s.append(this.text(h));const a=i.truncated?VM(i):null;if(a){const h=document.createElement("code");h.className="cmd",h.textContent=a,s.append(h,this.button("copy","copy command","Copy the git diff command",()=>{navigator.clipboard?.writeText(a).then(()=>this.host.announce("command copied"),()=>this.host.announce("copy failed: select the command instead"))}))}if(r==="newer"&&s.append(this.text(`Newer commits arrived. Chart covers what this diff shows, up to ${is(i.at)}; anything newer stays fogged.`)),i.since!==null){const h=document.createElement("div");h.className="log",h.append(this.bitmap("captain's log",ht.dim),e.log),s.append(h)}const l=document.createElement("div");l.className="actions";const c=r==="stale";return i.since!==null&&l.append(this.button("chart",c?"chart (reload first)":"chart",c?"Chart: reload the diff first":`Chart ${e.file.path}: mark this change reviewed, up to ${is(i.at)}`,()=>{this.chart()},c)),c&&l.append(this.button("reload","reload diff","Reload the diff",()=>{this.openDiff(e.file)})),l.append(this.button("back","back","Back to the list of unseen files",()=>this.back())),s.append(l,e.pre),s}render(e){const t=this.closed?null:this.open?.file.fileId??null;t!==this.told&&(this.told=t,this.host.focusFile?.(t));const i=this.fog;if(this.root.hidden=this.closed||i===null&&!this.unavailable,this.root.hidden)return;if(!i){this.root.replaceChildren(this.heading(this.home.name,"h2"),this.text("The fog view isn't available, so nothing can be reviewed or charted right now. Everything counts as fogged until it loads."));return}this.root.setAttribute("aria-busy",String(this.busy));const s=document.activeElement instanceof HTMLElement&&document.activeElement.closest("#panel")?document.activeElement:null,r=this.open?.pre,o=r?.isConnected?{pre:r,top:r.scrollTop,left:r.scrollLeft}:null,a=document.createElement("div");a.className="top",a.append(this.heading(this.home.name,"h2"),this.button("close","close","Close the review panel",()=>this.close()));const l=[a],c=this.baselineBox(i);c&&l.push(c),l.push(this.open?this.diffBox(this.open,i):this.listBox()),this.note&&l.push(this.text(this.note)),this.root.replaceChildren(...l),o&&(o.pre.scrollTop=o.top,o.pre.scrollLeft=o.left);const h=e??(s===null?void 0:s===this.open?.pre?"pre":s.dataset.key??"");if(h===void 0)return;const u=f=>this.root.querySelector(`[data-key="${CSS.escape(f)}"]:not(:disabled)`);(h==="pre"&&this.open?this.open.pre:(h?u(h):null)??this.root.querySelector("li button")??u("close"))?.focus({preventScroll:!0})}}const KM="(prefers-reduced-motion: reduce)",ZM=Math.round($p*Ct/1e3),wm=n=>n instanceof Mt?n:new Mt("The view hit an internal error.",[n instanceof Error?n.message:String(n)]),Il=n=>n.slice(0,7),Ud=n=>`${n} ${n===1?"file":"files"}`;function Od(n,e,t,i){if("fog"in e&&e.fog.head===n)return{fog:e.fog,notice:i?`fog view updated (${Il(n)})`:null,held:!1};const s="fog"in e?`fog not applied: the fog is of ${Il(e.fog.head)} but the layout of ${Il(n)} (different scans); waiting for the next update`:`fog view unavailable: ${wm(e.error).message}`;return{fog:t?.head===n?t:null,notice:s,held:!0}}async function JM(n,e,t){const i=matchMedia(KM);let s=i.matches,r=!1,o=ri.default,a=null,l=null,c=!0,h=-1,u=0,d=!1,f=!1,p=null,_=!1,m=null;const g=new sx(bv);let M=null;const T=()=>{const K=n.homePose(x());K&&(M=K,g.reset(K))},y=new YM({client:t,fogTicket:()=>n.fogTicket(),applyFog:(K,Me)=>n.applyFog(K,Me),announce:K=>e.announce(K),release:()=>n.pass.canvas.focus({preventScroll:!0}),beaconTicket:()=>D.ticket(),applyBeacons:(K,Me)=>D.apply(K,p,Me),focusFile:K=>{n.focusFile=K,n.focusSince=x(),C(),S()}}),A=new OM({client:t,open:(K,Me)=>ye(K,Me),announce:K=>e.announce(K),release:()=>n.pass.canvas.focus({preventScroll:!0})}),S=()=>{c=!0,Re.wake()},v=()=>{const K=devicePixelRatio||1;n.resize(o,innerWidth,innerHeight,K),e.scale(n.labels.px,K),y.scale(n.labels.px,K),A.scale(n.labels.px,K),S()},x=()=>u,C=()=>{const K=n.model;K&&e.summary([yM(K,a,n.fog,n.beacons),...n.coChangeLines(a)].join(". "))},R=()=>{const K=n.model,Me=a===null?null:K?.planets[a];e.announce(Me?`focused ${_m(Me,n.fog).join(", ")}`:"free flight"),C()},L=(K,Me=null)=>{a=K,n.focusSince=x(),l=K===null?null:n.model?.planets[K]?.dirId??null;const be=K===null?void 0:n.model?.planets[K],Xe=be&&Me!==null?zg(be,Me,x()+(s?0:ZM)):void 0;g.focus(K===null?null:n.focusTarget(K,x()),s,Xe),y.select(l,K===null?null:n.model?.planets[K]?.path??null),R(),c=!0};let I="";n.onFog=K=>{y.setFog(K),A.setFog(K);const{cleared:Me,refogged:be}=n.fogChange,Xe=n.fogNotice;Me||be?e.announce(I=[Me?`charted ${Ud(Me)}`:"",be?`${Ud(be)} refogged`:""].filter(Boolean).join(", ")):Xe&&Xe!=="no fog view"&&e.announce(`${Xe}: every file is drawn uncharted until the next update`),C(),S()};const D=new Jv({view:n,client:t,announce:K=>e.announce(K),changed:()=>{C(),S()}}),E=new Qv({view:n,client:t,announce:K=>e.announce(K),changed:()=>{C(),S()}}),N=new cM({view:n,client:t,announce:K=>e.announce(K),redraw:()=>S(),release:()=>n.pass.canvas.focus({preventScroll:!0}),others:()=>[Oe("panel"),Oe("tree")]}),O=new w_({view:n,client:t,announce:K=>e.announce(K),redraw:()=>S(),release:()=>n.pass.canvas.focus({preventScroll:!0}),others:()=>[Oe("panel"),Oe("tree")],reframe:()=>{M!==null&&g.pose()===M&&!g.focused()&&!g.moving()&&(T(),S())}}),U=new sM({view:n,client:t,announce:K=>e.announce(K),redraw:()=>S(),release:()=>n.pass.canvas.focus({preventScroll:!0}),others:()=>[Oe("panel"),Oe("tree")]});n.onHomeMoved=()=>{M!==null&&g.pose()===M&&!g.focused()&&!g.moving()&&(T(),S())};const X=()=>{N.deselect(),O.deselect(),U.deselect()},G=()=>t.fog().then(K=>({fog:K}),K=>({error:K})),W=async()=>{try{const K=n.fogTicket(),Me=G(),be=await t.layout(),Xe=Od(be.source.head,await Me,n.fog,_);I="",await n.load(be,Xe.fog,{ticket:K}),p=be.source.head,_=Xe.held,e.clearError();const it=n.model;(!d||!f&&it.planets.length>0)&&T(),f=it.planets.length>0,d=!0;const Pt=l===null?-1:it.planets.findIndex(at=>at.dirId===l);if(Pt>=0){a=Pt,y.select(l,it.planets[Pt].path);const at=n.focusTarget(Pt,x());at&&g.track(at)}else a!==null&&L(null);A.setLayout(be),R(),I&&e.announce(I),Xe.notice&&e.announce(Xe.notice),m&&e.announce(m),N.refresh(p),O.refresh(p),U.refresh(p),D.refresh(p),E.refresh(p),S()}catch(K){const Me=wm(K);e.error(Me.title,Me.detail)}},J=async()=>{if(p===null)return;const K=n.fogTicket(),Me=Od(p,await G(),n.fog,_);Me.fog!==n.fog&&n.applyFog(Me.fog,K),_=Me.held,Me.notice&&e.announce(Me.notice)};let he=null,Ae=null;const Y=K=>(Ae!=="layout"&&(Ae=K),he||(he=(async()=>{for(;Ae!==null;){const Me=Ae;Ae=null,await(Me==="layout"?W():J())}he=null})(),he)),re=new BM(n.pass.canvas,{wake:()=>Re.wake(),click:(K,Me)=>{if(!d)return;const be=n.arrowAt(K,Me);if(be!==null){X(),L(be<0?null:be);return}if(N.pick(K,Me,g.pose(),x())){O.deselect(),U.deselect();return}if(O.pick(K,Me,g.pose(),x())){N.deselect(),U.deselect();return}if(U.pick(K,Me,g.pose(),x())){N.deselect(),O.deselect();return}const Xe=n.pickAt(K,Me,g.pose(),x());Xe!==null&&(X(),L(Xe))},cycle:K=>{X();const Me=n.model?.planets.length??0;Me!==0&&L(a===null?K>0?0:Me-1:(a+K+Me)%Me)},release:()=>{X(),L(null)},home:()=>{X(),n.model&&(T(),L(null))}}),ye=(K,Me)=>{const be=n.model;if(!(!d||!be)){if(X(),K.kind==="star"||K.kind==="moonlet")T(),L(null);else{const Xe=be.planets.findIndex(it=>it.dirId===K.planet);if(Xe<0){e.announce("not focused: its planet isn't on the map drawn now; waiting for the next update");return}L(Xe,K.kind==="settlement"||K.kind==="continent"?K.cell:null)}e.announce(Me),S()}},Re=gM(({frame:K,dtMs:Me})=>{if(u=K,!d)return;const be=x();let Xe=g.step(re.take(),Me);if(a!==null&&!g.focused()&&(a=l=null,y.select(null,null),R()),a!==null){const it=n.focusTarget(a,be);it&&(Xe=g.track(it)||Xe)}!Xe&&!c&&be===h||(N.dock(be,g.pose(),a),O.dock(be,g.pose(),a),U.dock(be,g.pose(),a),n.draw(be,g.pose(),a),h=be,c=!1)},()=>!s||re.busy()||g.moving()||c,()=>!s),pe=K=>{s=K,n.reducedMotion=K,K&&g.settle(),e.setReducedMotion(K),S()};e.onPixelHeight=K=>{o=K,v()},e.onReducedMotion=K=>{r=!0,pe(K)},e.setReducedMotion(s),n.reducedMotion=s,i.addEventListener("change",()=>{r||pe(i.matches)}),addEventListener("resize",v);const De=[Oe("panel"),Oe("drone-panel"),Oe("crew-panel"),Oe("debris-panel"),Oe("tree")];n.covered=()=>uM(n.labels.canvas,De);const dt=new ResizeObserver(S);for(const K of De)dt.observe(K);v(),await Y("layout");let Ce=!1;t.follow(K=>{K.type==="rescan"?(m=K.ok?null:`automatic rescan failed (exit ${K.exitCode}): showing the last scan; the terminal running \`commet open\` says why`,e.announce(m??"automatic rescan works again")):K.type==="layout"||K.type==="fog"?(Y(K.type),K.type==="fog"&&E.refresh(p)):K.type==="snapshot"&&K.head===p?(N.refresh(p),O.refresh(p),U.refresh(p),D.refresh(p),E.refresh(p)):K.type==="beacons"&&D.refresh(p)},K=>{if(K==="live"){m=null,Y("layout"),Ce&&e.announce("live updates resumed"),Ce=!1;return}Ce=!0,e.announce(K)}),n.pass.canvas.focus({preventScroll:!0})}function kd(n,e,t,i){n.querySelector("canvas.bitmap")?.remove();const s=co(e,t,i,ht.ink);s.classList.add("bitmap"),n.prepend(s)}class jM{hud=Oe("hud");pixel=Oe("pixel");motion=Oe("motion");pixelLabel=Oe("pixel-control");motionLabel=Oe("motion-control");status=Oe("status");summaryBox=Oe("summary");errorBox=Oe("error");px=2;dpr=1;onPixelHeight=()=>{};onReducedMotion=()=>{};constructor(){this.pixel.min=String(ri.min),this.pixel.max=String(ri.max),this.pixel.value=String(ri.default),this.pixel.addEventListener("input",()=>{this.onPixelHeight(Number(this.pixel.value)),this.paint()}),this.motion.addEventListener("change",()=>this.onReducedMotion(this.motion.checked))}show(){this.hud.hidden=!1}setReducedMotion(e){this.motion.checked=e}scale(e,t){this.px=e,this.dpr=t,this.paint()}paint(){kd(this.pixelLabel,`pixels ${this.pixel.value}`,this.px,this.dpr),kd(this.motionLabel,"reduce motion",this.px,this.dpr)}summary(e){this.summaryBox.textContent=e}announce(e){this.status.textContent=e}error(e,t){const i=this.errorBox;i.replaceChildren();const s=document.createElement("p");s.className="sr",s.textContent=[e,...t].join(" "),i.append(s),[e,...t].forEach((r,o)=>{const a=co(r,this.px,this.dpr,o===0?ht.ink:ht.dim);a.classList.add("line"),i.append(a)}),i.hidden=!1}clearError(){this.errorBox.hidden=!0,this.errorBox.replaceChildren()}}const Dl="commet-demo.1",Em="manifest.json",QM=[He.snapshot,He.layout,He.fog,He.drones,He.crew,He.beacons,He.cochange,He.debris],Am={[He.unseen]:"home",[He.diff]:"fileId",[He.droneDetail]:"key",[He.crewDetail]:"person",[He.debrisDetail]:"id"},ey=/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}\.json$/,ty=/^(?:[a-z]_[A-Za-z0-9_-]{1,128}|star)$/;function js(n,e){const t=Am[n];return t===void 0?n:`${n}?${new URLSearchParams({[t]:e??""})}`}const ny=n=>js(He.unseen,n??Q0);function iy(n){const e=n.indexOf("?"),t=e<0?n:n.slice(0,e);if(e<0)return QM.includes(t)?null:"is not a read route a demo can bake";const i=Am[t];if(i===void 0)return"is not a per-item route";const s=[...new URLSearchParams(n.slice(e+1))];return s.length!==1||s[0][0]!==i?`must name exactly one ${i}`:ty.test(s[0][1])?js(t,s[0][1])===n?null:"is not in its canonical form":`has a ${i} that is not an id`}function sy(n){const e=[],t=n!==null&&typeof n=="object"&&!Array.isArray(n)?n:null;if(!t)throw new Error("the demo manifest is not an object");t.schemaVersion!==Dl&&e.push(`schemaVersion must be "${Dl}"`);const i=t.routes;if(i===null||typeof i!="object"||Array.isArray(i))e.push("routes must be an object");else{for(const[s,r]of Object.entries(i)){const o=iy(s);o&&e.push(`route ${JSON.stringify(s)} ${o}`),(typeof r!="string"||!ey.test(r)||r===Em)&&e.push(`route ${JSON.stringify(s)}: its file must be a plain .json name`)}He.layout in i||e.push(`routes must include ${He.layout}`),He.fog in i||e.push(`routes must include ${He.fog}`)}if(e.length)throw new Error(`the demo manifest is invalid: ${e.join("; ")}`);return{schemaVersion:Dl,routes:i}}async function ry(n,e,t=(i,s)=>fetch(i,s)){const i=new URL(n,e);if(i.origin!==e)throw new Error("the demo data must come from this site");const s={credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"},r=async c=>{const h=new URL(c,i);if(h.origin!==e||!h.pathname.startsWith(i.pathname))throw new Error("the demo data must come from this site");const u=await t(h.href,s);if(!u.ok)throw new Error(`the demo data file ${c} answered ${u.status}`);return u.text()};let o;try{o=JSON.parse(await r(Em))}catch(c){throw c instanceof SyntaxError?new Error("the demo manifest is not JSON"):c}const a=sy(o),l=new Map;return{routes:Object.keys(a.routes),read:c=>{const h=a.routes[c];if(h===void 0)return Promise.reject(new Error(`the demo data has no file for ${c}`));let u=l.get(h);return u||(u=r(h),u.catch(()=>l.delete(h)),l.set(h,u)),u}}}const on="the demo data",di=n=>new Mt(`This demo has no ${n}.`,["The demo runs on invented data, and it doesn't include this part."]),ss=n=>({ok:!1,error:"unknown-head",head:n});function oy(n){const e=E=>n.routes.includes(E),t=new Map,i=(E,N)=>{let O=t.get(E);return O||(O=n.read(E).then(N,U=>{throw new Mt("Some of the demo data couldn't be read.",[U instanceof Error?U.message:String(U)])}),O.catch(()=>t.delete(E)),t.set(E,O)),O},s=()=>i(He.layout,E=>hv(E,on)),r=()=>i(He.fog,E=>uv(E,on)),o=E=>i(E,N=>gn(N,"unseen list",on,ov)),a=()=>n.routes.filter(E=>E.startsWith(`${He.unseen}?`)),l=new Map,c=new Set,h=[],u=[],d=new Set;let f=0;const p=new Set,_=E=>{setTimeout(()=>{for(const N of p)N(E)},0)},m=E=>h.length>0||l.has(E),g=async()=>{const E=await r(),N=X=>({...X,fogged:0,haze:X.haze+X.fogged}),O=E.planets.map(X=>({...X}));let U={...E.star};if(h.length>0)O.forEach((X,G)=>{O[G]={dirId:X.dirId,...N(X)}}),U=N(U);else for(const X of l.values()){const G=X==="star"?U:O.find(W=>W.dirId===X);G.fogged--,G.haze++}return{...E,baseline:h.at(-1)??E.baseline,charted:E.charted||c.size>0,files:E.files.map(X=>X.state==="fogged"&&m(X.fileId)?{fileId:X.fileId,state:"haze",reasons:[],since:null}:X),planets:O,star:U}},M=async E=>{const N=await s();if(N.star.moonlets.some(O=>O.fileId===E))return"star";for(const O of N.planets)if(O.surface.settlements.some(U=>U.fileId===E)||O.moons.some(U=>U.fileId===E))return O.dirId;for(const O of a()){const U=await o(O).catch(()=>null);if(U?.ok&&U.files.some(X=>X.fileId===E))return U.home??"star"}return null},T=async E=>{for(const O of a()){const U=await o(O).catch(()=>null),X=U?.ok?U.files.find(G=>G.fileId===E):void 0;if(X)return X.path}const N=[...e(He.cochange)?(await A().catch(()=>null))?.files??[]:[],...e(He.beacons)?(await S().catch(()=>null))?.beacons??[]:[]].find(O=>O.fileId===E);return N?N.path:e(He.snapshot)?(await v().catch(()=>null))?.files.find(O=>O.id===E)?.path??null:null},y=async()=>(await s()).source.head,A=()=>i(He.cochange,E=>gv(E,on)),S=()=>i(He.beacons,E=>pv(E,on)),v=()=>i(He.snapshot,E=>vv(E,on)),x=async()=>{if(!e(He.beacons))throw di("beacons");const E=await S();return{...E,beacons:[...E.beacons.filter(N=>!d.has(N.fileId)),...u]}};return{wrote:()=>f>0,layout:s,fog:g,drones:async()=>{if(!e(He.drones))throw di("agent sessions");return i(He.drones,E=>dv(E,on))},droneDetail:async(E,N)=>{const O=await y();if(N!==O)return ss(O);const U=js(He.droneDetail,E);return e(U)?i(U,X=>gn(X,"session detail",on,Cg)):{ok:!1,error:"no-such-session"}},crew:async()=>{if(!e(He.crew))throw di("crew");return i(He.crew,E=>fv(E,on))},crewDetail:async(E,N)=>{const O=await y();if(N!==O)return ss(O);const U=js(He.crewDetail,E);return e(U)?i(U,X=>gn(X,"crew detail",on,gg)):{ok:!1,error:"no-such-person"}},debris:async()=>{if(!e(He.debris))throw di("debris");return i(He.debris,E=>mv(E,on))},debrisDetail:async(E,N)=>{const O=await y();if(N!==O)return ss(O);const U=js(He.debrisDetail,E);return e(U)?i(U,X=>gn(X,"debris detail",on,Eg)):{ok:!1,error:"no-such-item"}},unseen:async(E,N)=>{const O=await g();if(N!==O.head)return ss(O.head);const U=E===null?O.star:O.planets.find(J=>J.dirId===E);if(!U)return{ok:!1,error:"no-such-home"};const X=ny(E);if(!e(X)){if(U.fogged===0)return{ok:!0,at:N,home:E,files:[]};throw di("review list for this planet")}const G=await o(X);if(!G.ok)throw new Mt(`The unseen list from ${on} is a refusal.`);const W=G.files.filter(J=>!m(J.fileId));return{ok:!0,at:N,home:E,files:W}},diff:async(E,N)=>{const O=await g();if(N!==O.head)return ss(O.head);const U=O.files.find(G=>G.fileId===E);if(!U)return{ok:!1,error:"no-such-file"};if(U.state!=="fogged")return{ok:!0,fileId:E,at:N,since:null,base:null,sections:[],truncated:!1,shownLines:0};const X=js(He.diff,E);if(!e(X))throw di("diff for this file");return i(X,G=>gn(G,"diff",on,av))},chart:async E=>{const N=await y();if(E.at!==N)return ss(N);if(E.kind==="baseline")h.push(E.at);else if(E.kind==="baseline-undo"){if(h.length===0)return{ok:!1,error:(await r()).baseline===null?"no baseline to undo":"the demo can't undo the baseline its invented data starts with"};h.pop()}else{const O=(await r()).files.find(U=>U.fileId===E.fileId);if(!O)return{ok:!1,error:"no such file at that head"};if(O.state==="fogged"&&!l.has(O.fileId)){const U=await M(O.fileId);if(U===null)return{ok:!1,error:"the demo data doesn't say where this file is"};l.set(O.fileId,U)}c.add(O.fileId)}return f++,_({type:"fog",head:N}),{ok:!0,fog:await g()}},beacons:x,beacon:async E=>{if(!e(He.beacons))throw di("beacons");const N=await y();if(E.at!==N)return ss(N);const O=Ih(E.text);if(O)return{ok:!1,error:O};if(!(await r()).files.some(W=>W.fileId===E.fileId))return{ok:!1,error:"no such file at that head"};const[U,X]=await Promise.all([M(E.fileId),T(E.fileId)]);if(U===null||X===null)return{ok:!1,error:"the demo data doesn't say where this file is"};const G=u.findIndex(W=>W.fileId===E.fileId);return G>=0&&u.splice(G,1),d.add(E.fileId),u.push({fileId:E.fileId,path:X,home:U,at:E.at,text:E.text}),f++,_({type:"beacons",head:N}),{ok:!0,beacons:await x()}},cochange:async()=>{if(!e(He.cochange))throw di("co-change data");const E=await A(),N=E.flags.filter(O=>h.length===0&&!c.has(O.fileId));return{...E,flags:N,dismissed:E.dismissed+E.flags.length-N.length}},files:async()=>{if(!e(He.snapshot))throw di("file list");return v()},follow(E){return p.add(E),()=>{p.delete(E)}}}}const Jh="187",ay=0,Bd=1,ly=2,ua=1,cy=2,Ir=3,As=0,Ft=1,ii=2,nr=0,$r=1,zd=2,Gd=3,Hd=4,hy=5,Zs=100,uy=101,dy=102,fy=103,py=104,my=200,gy=201,vy=202,xy=203,Tm=204,Rm=205,_y=206,My=207,yy=208,Sy=209,by=210,wy=211,Ey=212,Ay=213,Ty=214,Nc=0,Fc=1,Uc=2,jr=3,Oc=4,kc=5,Bc=6,zc=7,Cm=0,Ry=1,Cy=2,Ai=0,Pm=1,Lm=2,Im=3,Dm=4,Nm=5,Fm=6,Um=7,Om=300,lr=301,Qr=302,Nl=303,Fl=304,Gc=1e3,bi=1001,Hc=1002,_t=1003,Py=1004,Lo=1005,an=1006,Ul=1007,Wi=1008,vn=1009,km=1010,Bm=1011,eo=1012,jh=1013,ai=1014,Rn=1015,li=1016,Qh=1017,eu=1018,cr=1020,zm=35902,Gm=35899,Hm=1021,Vm=1022,Cn=1023,Ki=1026,Xi=1027,tu=1028,nu=1029,Ts=1030,iu=1031,su=1033,da=33776,fa=33777,pa=33778,ma=33779,Vc=35840,$c=35841,Wc=35842,Xc=35843,qc=36196,Yc=37492,Kc=37496,Zc=37488,Jc=37489,Ia=37490,jc=37491,Qc=37808,eh=37809,th=37810,nh=37811,ih=37812,sh=37813,rh=37814,oh=37815,ah=37816,lh=37817,ch=37818,hh=37819,uh=37820,dh=37821,fh=36492,ph=36494,mh=36495,gh=36283,vh=36284,Da=36285,xh=36286,Ly=3200,Vd=0,Iy=1,Vi="",Tn="srgb",to="srgb-linear",Na="linear",ot="srgb",Ol=7680,Dy=519,Ny=512,Fy=513,Uy=514,$m=515,Oy=516,ky=517,Wm=518,Xm=519,By=35044,zy=35048,$d="300 es",Gn=2e3,Fa=2001;function Gy(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}function Ua(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function Hy(){const n=Ua("canvas");return n.style.display="block",n}const Wd={};function Xd(...n){const e="THREE."+n.shift();console.log(e,...n)}function qm(n){const e=n[0];if(typeof e=="string"&&e.startsWith("TSL:")){const t=n[1];t&&t.isStackTrace?n[0]+=" "+t.getLocation():n[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return n}function Ne(...n){n=qm(n);const e="THREE."+n.shift();{const t=n[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...n)}}function tt(...n){n=qm(n);const e="THREE."+n.shift();{const t=n[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...n)}}function ga(...n){const e=n.join(" ");e in Wd||(Wd[e]=!0,Ne(...n))}function Vy(n,e,t){return new Promise(function(i,s){function r(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:s();break;case n.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:i()}}setTimeout(r,t)})}const $y={[Nc]:Nc,[Uc]:Bc,[Oc]:Oc,[jr]:kc,[Fc]:Fc,[Bc]:Uc,[zc]:zc,[kc]:jr};class Rs{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});const i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){const i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){const i=this._listeners;if(i===void 0)return;const s=i[e];if(s!==void 0){const r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){const t=this._listeners;if(t===void 0)return;const i=t[e.type];if(i!==void 0){e.target=this;const s=i.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}}const Zt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];let qd=1234567;const Wr=Math.PI/180,no=180/Math.PI;function mr(){const n=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Zt[n&255]+Zt[n>>8&255]+Zt[n>>16&255]+Zt[n>>24&255]+"-"+Zt[e&255]+Zt[e>>8&255]+"-"+Zt[e>>16&15|64]+Zt[e>>24&255]+"-"+Zt[t&63|128]+Zt[t>>8&255]+"-"+Zt[t>>16&255]+Zt[t>>24&255]+Zt[i&255]+Zt[i>>8&255]+Zt[i>>16&255]+Zt[i>>24&255]).toLowerCase()}function Ze(n,e,t){return Math.max(e,Math.min(t,n))}function ru(n,e){return(n%e+e)%e}function Wy(n,e,t,i,s){return i+(n-e)*(s-i)/(t-e)}function Xy(n,e,t){return n!==e?(t-n)/(e-n):0}function Xr(n,e,t){return(1-t)*n+t*e}function qy(n,e,t,i){return Xr(n,e,1-Math.exp(-t*i))}function Yy(n,e=1){return e-Math.abs(ru(n,e*2)-e)}function Ky(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*(3-2*n))}function Zy(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*n*(n*(n*6-15)+10))}function Jy(n,e){return n+Math.floor(Math.random()*(e-n+1))}function jy(n,e){return n+Math.random()*(e-n)}function Qy(n){return n*(.5-Math.random())}function eS(n){n!==void 0&&(qd=n);let e=qd+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function tS(n){return n*Wr}function nS(n){return n*no}function iS(n){return n>0&&Number.isInteger(n)&&2**Math.round(Math.log2(n))===n}function sS(n){return Math.pow(2,Math.ceil(Math.log(n)/Math.LN2))}function Ym(n){return Math.pow(2,Math.floor(Math.log(n)/Math.LN2))}function rS(n,e,t,i,s){const r=Math.cos,o=Math.sin,a=r(t/2),l=o(t/2),c=r((e+i)/2),h=o((e+i)/2),u=r((e-i)/2),d=o((e-i)/2),f=r((i-e)/2),p=o((i-e)/2);switch(s){case"XYX":n.set(a*h,l*u,l*d,a*c);break;case"YZY":n.set(l*d,a*h,l*u,a*c);break;case"ZXZ":n.set(l*u,l*d,a*h,a*c);break;case"XZX":n.set(a*h,l*p,l*f,a*c);break;case"YXY":n.set(l*f,a*h,l*p,a*c);break;case"ZYZ":n.set(l*p,l*f,a*h,a*c);break;default:Ne("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function ou(n){switch(n.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Km(n,e){if(e.constructor===Float32Array)return n;const t=ou(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(n/t,-1)}function Zm(n,e){if(e.constructor===Float32Array)return n;const t=ou(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(n*t)}const oS={DEG2RAD:Wr,RAD2DEG:no,generateUUID:mr,clamp:Ze,euclideanModulo:ru,mapLinear:Wy,inverseLerp:Xy,lerp:Xr,damp:qy,pingpong:Yy,smoothstep:Ky,smootherstep:Zy,randInt:Jy,randFloat:jy,randFloatSpread:Qy,seededRandom:eS,degToRad:tS,radToDeg:nS,isPowerOfTwo:iS,ceilPowerOfTwo:sS,floorPowerOfTwo:Ym,setQuaternionFromProperEuler:rS,normalize:Zm,denormalize:Km};class Be{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){const t=this.x,i=this.y,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6],this.y=s[1]*t+s[4]*i+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Ze(this.x,e.x,t.x),this.y=Ze(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=Ze(this.x,e,t),this.y=Ze(this.y,e,t),this}clampLength(e,t){const i=this.length();return this.divideScalar(i||1).multiplyScalar(Ze(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const i=this.dot(e)/t;return Math.acos(Ze(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){const i=Math.cos(t),s=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*i-o*s+e.x,this.y=r*s+o*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class ci{constructor(e=0,t=0,i=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=s}static slerpFlat(e,t,i,s,r,o,a){let l=i[s+0],c=i[s+1],h=i[s+2],u=i[s+3],d=r[o+0],f=r[o+1],p=r[o+2],_=r[o+3];if(u!==_||l!==d||c!==f||h!==p){let m=l*d+c*f+h*p+u*_;m<0&&(d=-d,f=-f,p=-p,_=-_,m=-m);let g=1-a;if(m<.9995){const M=Math.acos(m),T=Math.sin(M);g=Math.sin(g*M)/T,a=Math.sin(a*M)/T,l=l*g+d*a,c=c*g+f*a,h=h*g+p*a,u=u*g+_*a}else{l=l*g+d*a,c=c*g+f*a,h=h*g+p*a,u=u*g+_*a;const M=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=M,c*=M,h*=M,u*=M}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,i,s,r,o){const a=i[s],l=i[s+1],c=i[s+2],h=i[s+3],u=r[o],d=r[o+1],f=r[o+2],p=r[o+3];return e[t]=a*p+h*u+l*f-c*d,e[t+1]=l*p+h*d+c*u-a*f,e[t+2]=c*p+h*f+a*d-l*u,e[t+3]=h*p-a*u-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,s){return this._x=e,this._y=t,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){const i=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(i/2),h=a(s/2),u=a(r/2),d=l(i/2),f=l(s/2),p=l(r/2);switch(o){case"XYZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"YXZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"ZXY":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"ZYX":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"YZX":this._x=d*h*u+c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u-d*f*p;break;case"XZY":this._x=d*h*u-c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u+d*f*p;break;default:Ne("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){const i=t/2,s=Math.sin(i);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){const t=e.elements,i=t[0],s=t[4],r=t[8],o=t[1],a=t[5],l=t[9],c=t[2],h=t[6],u=t[10],d=i+a+u;if(d>0){const f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(o-s)*f}else if(i>a&&i>u){const f=2*Math.sqrt(1+i-a-u);this._w=(h-l)/f,this._x=.25*f,this._y=(s+o)/f,this._z=(r+c)/f}else if(a>u){const f=2*Math.sqrt(1+a-i-u);this._w=(r-c)/f,this._x=(s+o)/f,this._y=.25*f,this._z=(l+h)/f}else{const f=2*Math.sqrt(1+u-i-a);this._w=(o-s)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Ze(this.dot(e),-1,1)))}rotateTowards(e,t){const i=this.angleTo(e);if(i===0)return this;const s=Math.min(1,t/i);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){const i=e._x,s=e._y,r=e._z,o=e._w,a=t._x,l=t._y,c=t._z,h=t._w;return this._x=i*h+o*a+s*c-r*l,this._y=s*h+o*l+r*a-i*c,this._z=r*h+o*c+i*l-s*a,this._w=o*h-i*a-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let i=e._x,s=e._y,r=e._z,o=e._w,a=this.dot(e);a<0&&(i=-i,s=-s,r=-r,o=-o,a=-a);let l=1-t;if(a<.9995){const c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+i*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this._onChangeCallback()}else this._x=this._x*l+i*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this.normalize();return this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){const e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class z{static{this.prototype.isVector3=!0}constructor(e=0,t=0,i=0){this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Yd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Yd.setFromAxisAngle(e,t))}applyMatrix3(e){const t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*i+r[6]*s,this.y=r[1]*t+r[4]*i+r[7]*s,this.z=r[2]*t+r[5]*i+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){const t=this.x,i=this.y,s=this.z,r=e.elements,o=1/(r[3]*t+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*i+r[8]*s+r[12])*o,this.y=(r[1]*t+r[5]*i+r[9]*s+r[13])*o,this.z=(r[2]*t+r[6]*i+r[10]*s+r[14])*o,this}applyQuaternion(e){const t=this.x,i=this.y,s=this.z,r=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*s-a*i),h=2*(a*t-r*s),u=2*(r*i-o*t);return this.x=t+l*c+o*u-a*h,this.y=i+l*h+a*c-r*u,this.z=s+l*u+r*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){const t=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*i+r[8]*s,this.y=r[1]*t+r[5]*i+r[9]*s,this.z=r[2]*t+r[6]*i+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Ze(this.x,e.x,t.x),this.y=Ze(this.y,e.y,t.y),this.z=Ze(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=Ze(this.x,e,t),this.y=Ze(this.y,e,t),this.z=Ze(this.z,e,t),this}clampLength(e,t){const i=this.length();return this.divideScalar(i||1).multiplyScalar(Ze(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){const i=e.x,s=e.y,r=e.z,o=t.x,a=t.y,l=t.z;return this.x=s*l-r*a,this.y=r*o-i*l,this.z=i*a-s*o,this}projectOnVector(e){const t=e.lengthSq();if(t===0)return this.set(0,0,0);const i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return kl.copy(this).projectOnVector(e),this.sub(kl)}reflect(e){return this.sub(kl.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const i=this.dot(e)/t;return Math.acos(Ze(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,i=this.y-e.y,s=this.z-e.z;return t*t+i*i+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){const s=Math.sin(t)*e;return this.x=s*Math.sin(i),this.y=Math.cos(t)*e,this.z=s*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){const t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const e=Math.random()*Math.PI*2,t=Math.random()*2-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}const kl=new z,Yd=new ci;class ke{static{this.prototype.isMatrix3=!0}constructor(e,t,i,s,r,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,o,a,l,c)}set(e,t,i,s,r,o,a,l,c){const h=this.elements;return h[0]=e,h[1]=s,h[2]=a,h[3]=t,h[4]=r,h[5]=l,h[6]=i,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){const t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){const t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const i=e.elements,s=t.elements,r=this.elements,o=i[0],a=i[3],l=i[6],c=i[1],h=i[4],u=i[7],d=i[2],f=i[5],p=i[8],_=s[0],m=s[3],g=s[6],M=s[1],T=s[4],y=s[7],A=s[2],S=s[5],v=s[8];return r[0]=o*_+a*M+l*A,r[3]=o*m+a*T+l*S,r[6]=o*g+a*y+l*v,r[1]=c*_+h*M+u*A,r[4]=c*m+h*T+u*S,r[7]=c*g+h*y+u*v,r[2]=d*_+f*M+p*A,r[5]=d*m+f*T+p*S,r[8]=d*g+f*y+p*v,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){const e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return t*o*h-t*a*c-i*r*h+i*a*l+s*r*c-s*o*l}invert(){const e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=h*o-a*c,d=a*l-h*r,f=c*r-o*l,p=t*u+i*d+s*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);const _=1/p;return e[0]=u*_,e[1]=(s*c-h*i)*_,e[2]=(a*i-s*o)*_,e[3]=d*_,e[4]=(h*t-s*l)*_,e[5]=(s*r-a*t)*_,e[6]=f*_,e[7]=(i*l-c*t)*_,e[8]=(o*t-i*r)*_,this}transpose(){let e;const t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){const t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,s,r,o,a){const l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*o+c*a)+o+e,-s*c,s*l,-s*(-c*o+l*a)+a+t,0,0,1),this}scale(e,t){return ga("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Bl.makeScale(e,t)),this}rotate(e){return ga("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Bl.makeRotation(-e)),this}translate(e,t){return ga("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Bl.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){const t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){const t=this.elements,i=e.elements;for(let s=0;s<9;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){const i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}}const Bl=new ke,Kd=new ke().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Zd=new ke().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function aS(){const n={enabled:!0,workingColorSpace:to,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===ot&&(s.r=Ti(s.r),s.g=Ti(s.g),s.b=Ti(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===ot&&(s.r=ir(s.r),s.g=ir(s.g),s.b=ir(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Vi?Na:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[o].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[to]:{primaries:e,whitePoint:i,transfer:Na,toXYZ:Kd,fromXYZ:Zd,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Tn},outputColorSpaceConfig:{drawingBufferColorSpace:Tn}},[Tn]:{primaries:e,whitePoint:i,transfer:ot,toXYZ:Kd,fromXYZ:Zd,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Tn}}}),n}const Ke=aS();function Ti(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function ir(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}let Ds;class lS{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{Ds===void 0&&(Ds=Ua("canvas")),Ds.width=e.width,Ds.height=e.height;const s=Ds.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),i=Ds}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){const t=Ua("canvas");t.width=e.width,t.height=e.height;const i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);const s=i.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=Ti(r[o]/255)*255;return i.putImageData(s,0,0),t}else if(e.data){const t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(Ti(t[i]/255)*255):t[i]=Ti(t[i]);return{data:t,width:e.width,height:e.height}}else return Ne("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}}let cS=0;class au{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:cS++}),this.uuid=mr(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){const t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];const i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(zl(s[o].image)):r.push(zl(s[o]))}else r=zl(s);i.url=r}return t||(e.images[this.uuid]=i),i}}function zl(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?lS.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(Ne("Texture: Unable to serialize Texture."),{})}let hS=0;const Gl=new z;class rn extends Rs{constructor(e=rn.DEFAULT_IMAGE,t=rn.DEFAULT_MAPPING,i=bi,s=bi,r=an,o=Wi,a=Cn,l=vn,c=rn.DEFAULT_ANISOTROPY,h=Vi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:hS++}),this.uuid=mr(),this.name="",this.source=new au(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new Be(0,0),this.repeat=new Be(1,1),this.center=new Be(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new ke,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Gl).x}get height(){return this.source.getSize(Gl).y}get depth(){return this.source.getSize(Gl).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(const t in e){const i=e[t];if(i===void 0){Ne(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}const s=this[t];if(s===void 0){Ne(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[t]=i}}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];const i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Om)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Gc:e.x=e.x-Math.floor(e.x);break;case bi:e.x=e.x<0?0:1;break;case Hc:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Gc:e.y=e.y-Math.floor(e.y);break;case bi:e.y=e.y<0?0:1;break;case Hc:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}}rn.DEFAULT_IMAGE=null;rn.DEFAULT_MAPPING=Om;rn.DEFAULT_ANISOTROPY=1;class pt{static{this.prototype.isVector4=!0}constructor(e=0,t=0,i=0,s=1){this.x=e,this.y=t,this.z=i,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,s){return this.x=e,this.y=t,this.z=i,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){const t=this.x,i=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*i+o[8]*s+o[12]*r,this.y=o[1]*t+o[5]*i+o[9]*s+o[13]*r,this.z=o[2]*t+o[6]*i+o[10]*s+o[14]*r,this.w=o[3]*t+o[7]*i+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);const t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,s,r;const l=e.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],p=l[9],_=l[2],m=l[6],g=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-_)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+_)<.1&&Math.abs(p+m)<.1&&Math.abs(c+f+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;const T=(c+1)/2,y=(f+1)/2,A=(g+1)/2,S=(h+d)/4,v=(u+_)/4,x=(p+m)/4;return T>y&&T>A?T<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(T),s=S/i,r=v/i):y>A?y<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),i=S/s,r=x/s):A<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(A),i=v/r,s=x/r),this.set(i,s,r,t),this}let M=Math.sqrt((m-p)*(m-p)+(u-_)*(u-_)+(d-h)*(d-h));return Math.abs(M)<.001&&(M=1),this.x=(m-p)/M,this.y=(u-_)/M,this.z=(d-h)/M,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Ze(this.x,e.x,t.x),this.y=Ze(this.y,e.y,t.y),this.z=Ze(this.z,e.z,t.z),this.w=Ze(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=Ze(this.x,e,t),this.y=Ze(this.y,e,t),this.z=Ze(this.z,e,t),this.w=Ze(this.w,e,t),this}clampLength(e,t){const i=this.length();return this.divideScalar(i||1).multiplyScalar(Ze(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class uS extends Rs{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:an,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new pt(0,0,e,t),this.scissorTest=!1,this.viewport=new pt(0,0,e,t),this.textures=[];const s=i.count;for(let r=0;r<s;r++)this.textures[r]=new rn({width:e,height:t,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(e={}){const t={minFilter:an,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=t,this.textures[s].image.depth=i,this.textures[s].isData3DTexture!==!0&&(this.textures[s].isArrayTexture=this.textures[s].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;const s=Object.assign({},e.textures[t].image);this.textures[t].source=new au(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){const t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Wn extends uS{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}}class Jm extends rn{constructor(e=null,t=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=_t,this.minFilter=_t,this.wrapR=bi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}}class dS extends rn{constructor(e=null,t=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:s},this.magFilter=_t,this.minFilter=_t,this.wrapR=bi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}}class We{static{this.prototype.isMatrix4=!0}constructor(e,t,i,s,r,o,a,l,c,h,u,d,f,p,_,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,s,r,o,a,l,c,h,u,d,f,p,_,m)}set(e,t,i,s,r,o,a,l,c,h,u,d,f,p,_,m){const g=this.elements;return g[0]=e,g[4]=t,g[8]=i,g[12]=s,g[1]=r,g[5]=o,g[9]=a,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=_,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new We().fromArray(this.elements)}copy(e){const t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){const t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){const t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),i.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();const t=this.elements,i=e.elements,s=1/Ns.setFromMatrixColumn(e,0).length(),r=1/Ns.setFromMatrixColumn(e,1).length(),o=1/Ns.setFromMatrixColumn(e,2).length();return t[0]=i[0]*s,t[1]=i[1]*s,t[2]=i[2]*s,t[3]=0,t[4]=i[4]*r,t[5]=i[5]*r,t[6]=i[6]*r,t[7]=0,t[8]=i[8]*o,t[9]=i[9]*o,t[10]=i[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){const t=this.elements,i=e.x,s=e.y,r=e.z,o=Math.cos(i),a=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(e.order==="XYZ"){const d=o*h,f=o*u,p=a*h,_=a*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=f+p*c,t[5]=d-_*c,t[9]=-a*l,t[2]=_-d*c,t[6]=p+f*c,t[10]=o*l}else if(e.order==="YXZ"){const d=l*h,f=l*u,p=c*h,_=c*u;t[0]=d+_*a,t[4]=p*a-f,t[8]=o*c,t[1]=o*u,t[5]=o*h,t[9]=-a,t[2]=f*a-p,t[6]=_+d*a,t[10]=o*l}else if(e.order==="ZXY"){const d=l*h,f=l*u,p=c*h,_=c*u;t[0]=d-_*a,t[4]=-o*u,t[8]=p+f*a,t[1]=f+p*a,t[5]=o*h,t[9]=_-d*a,t[2]=-o*c,t[6]=a,t[10]=o*l}else if(e.order==="ZYX"){const d=o*h,f=o*u,p=a*h,_=a*u;t[0]=l*h,t[4]=p*c-f,t[8]=d*c+_,t[1]=l*u,t[5]=_*c+d,t[9]=f*c-p,t[2]=-c,t[6]=a*l,t[10]=o*l}else if(e.order==="YZX"){const d=o*l,f=o*c,p=a*l,_=a*c;t[0]=l*h,t[4]=_-d*u,t[8]=p*u+f,t[1]=u,t[5]=o*h,t[9]=-a*h,t[2]=-c*h,t[6]=f*u+p,t[10]=d-_*u}else if(e.order==="XZY"){const d=o*l,f=o*c,p=a*l,_=a*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=d*u+_,t[5]=o*h,t[9]=f*u-p,t[2]=p*u-f,t[6]=a*h,t[10]=_*u+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(fS,e,pS)}lookAt(e,t,i){const s=this.elements;return un.subVectors(e,t),un.lengthSq()===0&&(un.z=1),un.normalize(),Ni.crossVectors(i,un),Ni.lengthSq()===0&&(Math.abs(i.z)===1?un.x+=1e-4:un.z+=1e-4,un.normalize(),Ni.crossVectors(i,un)),Ni.normalize(),Io.crossVectors(un,Ni),s[0]=Ni.x,s[4]=Io.x,s[8]=un.x,s[1]=Ni.y,s[5]=Io.y,s[9]=un.y,s[2]=Ni.z,s[6]=Io.z,s[10]=un.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const i=e.elements,s=t.elements,r=this.elements,o=i[0],a=i[4],l=i[8],c=i[12],h=i[1],u=i[5],d=i[9],f=i[13],p=i[2],_=i[6],m=i[10],g=i[14],M=i[3],T=i[7],y=i[11],A=i[15],S=s[0],v=s[4],x=s[8],C=s[12],R=s[1],L=s[5],I=s[9],D=s[13],E=s[2],N=s[6],O=s[10],U=s[14],X=s[3],G=s[7],W=s[11],J=s[15];return r[0]=o*S+a*R+l*E+c*X,r[4]=o*v+a*L+l*N+c*G,r[8]=o*x+a*I+l*O+c*W,r[12]=o*C+a*D+l*U+c*J,r[1]=h*S+u*R+d*E+f*X,r[5]=h*v+u*L+d*N+f*G,r[9]=h*x+u*I+d*O+f*W,r[13]=h*C+u*D+d*U+f*J,r[2]=p*S+_*R+m*E+g*X,r[6]=p*v+_*L+m*N+g*G,r[10]=p*x+_*I+m*O+g*W,r[14]=p*C+_*D+m*U+g*J,r[3]=M*S+T*R+y*E+A*X,r[7]=M*v+T*L+y*N+A*G,r[11]=M*x+T*I+y*O+A*W,r[15]=M*C+T*D+y*U+A*J,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){const e=this.elements,t=e[0],i=e[4],s=e[8],r=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],u=e[6],d=e[10],f=e[14],p=e[3],_=e[7],m=e[11],g=e[15],M=l*f-c*d,T=a*f-c*u,y=a*d-l*u,A=o*f-c*h,S=o*d-l*h,v=o*u-a*h;return t*(_*M-m*T+g*y)-i*(p*M-m*A+g*S)+s*(p*T-_*A+g*v)-r*(p*y-_*S+m*v)}determinantAffine(){const e=this.elements,t=e[0],i=e[4],s=e[8],r=e[1],o=e[5],a=e[9],l=e[2],c=e[6],h=e[10];return t*(o*h-a*c)-i*(r*h-a*l)+s*(r*c-o*l)}transpose(){const e=this.elements;let t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){const s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=i),this}invert(){const e=this.elements,t=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=e[9],d=e[10],f=e[11],p=e[12],_=e[13],m=e[14],g=e[15],M=t*a-i*o,T=t*l-s*o,y=t*c-r*o,A=i*l-s*a,S=i*c-r*a,v=s*c-r*l,x=h*_-u*p,C=h*m-d*p,R=h*g-f*p,L=u*m-d*_,I=u*g-f*_,D=d*g-f*m,E=M*D-T*I+y*L+A*R-S*C+v*x;if(E===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const N=1/E;return e[0]=(a*D-l*I+c*L)*N,e[1]=(s*I-i*D-r*L)*N,e[2]=(_*v-m*S+g*A)*N,e[3]=(d*S-u*v-f*A)*N,e[4]=(l*R-o*D-c*C)*N,e[5]=(t*D-s*R+r*C)*N,e[6]=(m*y-p*v-g*T)*N,e[7]=(h*v-d*y+f*T)*N,e[8]=(o*I-a*R+c*x)*N,e[9]=(i*R-t*I-r*x)*N,e[10]=(p*S-_*y+g*M)*N,e[11]=(u*y-h*S-f*M)*N,e[12]=(a*C-o*L-l*x)*N,e[13]=(t*L-i*C+s*x)*N,e[14]=(_*T-p*A-m*M)*N,e[15]=(h*A-u*T+d*M)*N,this}scale(e){const t=this.elements,i=e.x,s=e.y,r=e.z;return t[0]*=i,t[4]*=s,t[8]*=r,t[1]*=i,t[5]*=s,t[9]*=r,t[2]*=i,t[6]*=s,t[10]*=r,t[3]*=i,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){const e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,s))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){const t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){const t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){const t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){const i=Math.cos(t),s=Math.sin(t),r=1-i,o=e.x,a=e.y,l=e.z,c=r*o,h=r*a;return this.set(c*o+i,c*a-s*l,c*l+s*a,0,c*a+s*l,h*a+i,h*l-s*o,0,c*l-s*a,h*l+s*o,r*l*l+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,s,r,o){return this.set(1,i,r,0,e,1,o,0,t,s,1,0,0,0,0,1),this}compose(e,t,i){const s=this.elements,r=t._x,o=t._y,a=t._z,l=t._w,c=r+r,h=o+o,u=a+a,d=r*c,f=r*h,p=r*u,_=o*h,m=o*u,g=a*u,M=l*c,T=l*h,y=l*u,A=i.x,S=i.y,v=i.z;return s[0]=(1-(_+g))*A,s[1]=(f+y)*A,s[2]=(p-T)*A,s[3]=0,s[4]=(f-y)*S,s[5]=(1-(d+g))*S,s[6]=(m+M)*S,s[7]=0,s[8]=(p+T)*v,s[9]=(m-M)*v,s[10]=(1-(d+_))*v,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,i){const s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];const r=this.determinantAffine();if(r===0)return i.set(1,1,1),t.identity(),this;let o=Ns.set(s[0],s[1],s[2]).length();const a=Ns.set(s[4],s[5],s[6]).length(),l=Ns.set(s[8],s[9],s[10]).length();r<0&&(o=-o),Nn.copy(this);const c=1/o,h=1/a,u=1/l;return Nn.elements[0]*=c,Nn.elements[1]*=c,Nn.elements[2]*=c,Nn.elements[4]*=h,Nn.elements[5]*=h,Nn.elements[6]*=h,Nn.elements[8]*=u,Nn.elements[9]*=u,Nn.elements[10]*=u,t.setFromRotationMatrix(Nn),i.x=o,i.y=a,i.z=l,this}makePerspective(e,t,i,s,r,o,a=Gn,l=!1){const c=this.elements,h=2*r/(t-e),u=2*r/(i-s),d=(t+e)/(t-e),f=(i+s)/(i-s);let p,_;if(l)p=r/(o-r),_=o*r/(o-r);else if(a===Gn)p=-(o+r)/(o-r),_=-2*o*r/(o-r);else if(a===Fa)p=-o/(o-r),_=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=_,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,i,s,r,o,a=Gn,l=!1){const c=this.elements,h=2/(t-e),u=2/(i-s),d=-(t+e)/(t-e),f=-(i+s)/(i-s);let p,_;if(l)p=1/(o-r),_=o/(o-r);else if(a===Gn)p=-2/(o-r),_=-(o+r)/(o-r);else if(a===Fa)p=-1/(o-r),_=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=_,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){const t=this.elements,i=e.elements;for(let s=0;s<16;s++)if(t[s]!==i[s])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){const i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}}const Ns=new z,Nn=new We,fS=new z(0,0,0),pS=new z(1,1,1),Ni=new z,Io=new z,un=new z,Jd=new We,jd=new ci;class Zi{constructor(e=0,t=0,i=0,s=Zi.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,s=this._order){return this._x=e,this._y=t,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){const s=e.elements,r=s[0],o=s[4],a=s[8],l=s[1],c=s[5],h=s[9],u=s[2],d=s[6],f=s[10];switch(t){case"XYZ":this._y=Math.asin(Ze(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Ze(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(Ze(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Ze(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(Ze(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-Ze(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:Ne("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return Jd.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Jd,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return jd.setFromEuler(this),this.setFromQuaternion(jd,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Zi.DEFAULT_ORDER="XYZ";class jm{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}}let mS=0;const Qd=new z,Fs=new ci,fi=new We,Do=new z,yr=new z,gS=new z,vS=new ci,ef=new z(1,0,0),tf=new z(0,1,0),nf=new z(0,0,1),sf={type:"added"},xS={type:"removed"},Us={type:"childadded",child:null},Hl={type:"childremoved",child:null};class hn extends Rs{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:mS++}),this.uuid=mr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=hn.DEFAULT_UP.clone();const e=new z,t=new Zi,i=new ci,s=new z(1,1,1);function r(){i.setFromEuler(t,!1)}function o(){t.setFromQuaternion(i,void 0,!1)}t._onChange(r),i._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new We},normalMatrix:{value:new ke}}),this.matrix=new We,this.matrixWorld=new We,this.matrixAutoUpdate=hn.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=hn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new jm,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Fs.setFromAxisAngle(e,t),this.quaternion.multiply(Fs),this}rotateOnWorldAxis(e,t){return Fs.setFromAxisAngle(e,t),this.quaternion.premultiply(Fs),this}rotateX(e){return this.rotateOnAxis(ef,e)}rotateY(e){return this.rotateOnAxis(tf,e)}rotateZ(e){return this.rotateOnAxis(nf,e)}translateOnAxis(e,t){return Qd.copy(e).applyQuaternion(this.quaternion),this.position.add(Qd.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(ef,e)}translateY(e){return this.translateOnAxis(tf,e)}translateZ(e){return this.translateOnAxis(nf,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(fi.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?Do.copy(e):Do.set(e,t,i);const s=this.parent;this.updateWorldMatrix(!0,!1),yr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?fi.lookAt(yr,Do,this.up):fi.lookAt(Do,yr,this.up),this.quaternion.setFromRotationMatrix(fi),s&&(fi.extractRotation(s.matrixWorld),Fs.setFromRotationMatrix(fi),this.quaternion.premultiply(Fs.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(tt("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(sf),Us.child=e,this.dispatchEvent(Us),Us.child=null):tt("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}const t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(xS),Hl.child=e,this.dispatchEvent(Hl),Hl.child=null),this}removeFromParent(){const e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),fi.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),fi.multiply(e.parent.matrixWorld)),e.applyMatrix4(fi),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(sf),Us.child=e,this.dispatchEvent(Us),Us.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,s=this.children.length;i<s;i++){const o=this.children[i].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);const s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(yr,e,gS),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(yr,vS,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);const t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);const t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);const t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].traverseVisible(e)}traverseAncestors(e){const t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);const e=this.pivot;if(e!==null){const t=e.x,i=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*i-r[8]*s,r[13]+=i-r[1]*t-r[5]*i-r[9]*s,r[14]+=s-r[2]*t-r[6]*i-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);const t=this.children;for(let i=0,s=t.length;i<s;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t,i=!1){const s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),t===!0){const r=this.children;for(let o=0,a=r.length;o<a;o++)r[o].updateWorldMatrix(!1,!0,i)}}toJSON(e){const t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});const s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);const a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){const l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){const u=l[c];r(e.shapes,u)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(e.materials,this.material[l]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){const l=this.animations[a];s.animations.push(r(e.animations,l))}}if(t){const a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),u=o(e.shapes),d=o(e.skeletons),f=o(e.animations),p=o(e.nodes);a.length>0&&(i.geometries=a),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),d.length>0&&(i.skeletons=d),f.length>0&&(i.animations=f),p.length>0&&(i.nodes=p)}return i.object=s,i;function o(a){const l=[];for(const c in a){const h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){const s=e.children[i];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}}hn.DEFAULT_UP=new z(0,1,0);hn.DEFAULT_MATRIX_AUTO_UPDATE=!0;hn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;class Nt extends hn{constructor(){super(),this.isGroup=!0,this.type="Group"}}const _S={type:"move"};class Vl{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Nt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Nt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new z,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new z),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Nt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new z,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new z,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){const t=this._hand;if(t)for(const i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let s=null,r=null,o=null;const a=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(const _ of e.hand.values()){const m=t.getJointPose(_,i),g=this._getHandJoint(c,_);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}const h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,p=.005;c.inputState.pinching&&d>f+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));a!==null&&(s=t.getPose(e.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(_S)))}return a!==null&&(a.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){const i=new Nt;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}}const Qm={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Fi={h:0,s:0,l:0},No={h:0,s:0,l:0};function $l(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+(e-n)*6*t:t<1/2?e:t<2/3?n+(e-n)*6*(2/3-t):n}class Qe{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){const s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Tn){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Ke.colorSpaceToWorking(this,t),this}setRGB(e,t,i,s=Ke.workingColorSpace){return this.r=e,this.g=t,this.b=i,Ke.colorSpaceToWorking(this,s),this}setHSL(e,t,i,s=Ke.workingColorSpace){if(e=ru(e,1),t=Ze(t,0,1),i=Ze(i,0,1),t===0)this.r=this.g=this.b=i;else{const r=i<=.5?i*(1+t):i+t-i*t,o=2*i-r;this.r=$l(o,r,e+1/3),this.g=$l(o,r,e),this.b=$l(o,r,e-1/3)}return Ke.colorSpaceToWorking(this,s),this}setStyle(e,t=Tn){function i(r){r!==void 0&&parseFloat(r)<1&&Ne("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r;const o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:Ne("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){const r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);Ne("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Tn){const i=Qm[e.toLowerCase()];return i!==void 0?this.setHex(i,t):Ne("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Ti(e.r),this.g=Ti(e.g),this.b=Ti(e.b),this}copyLinearToSRGB(e){return this.r=ir(e.r),this.g=ir(e.g),this.b=ir(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Tn){return Ke.workingToColorSpace(Jt.copy(this),e),Math.round(Ze(Jt.r*255,0,255))*65536+Math.round(Ze(Jt.g*255,0,255))*256+Math.round(Ze(Jt.b*255,0,255))}getHexString(e=Tn){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Ke.workingColorSpace){Ke.workingToColorSpace(Jt.copy(this),t);const i=Jt.r,s=Jt.g,r=Jt.b,o=Math.max(i,s,r),a=Math.min(i,s,r);let l,c;const h=(a+o)/2;if(a===o)l=0,c=0;else{const u=o-a;switch(c=h<=.5?u/(o+a):u/(2-o-a),o){case i:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-i)/u+2;break;case r:l=(i-s)/u+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=Ke.workingColorSpace){return Ke.workingToColorSpace(Jt.copy(this),t),e.r=Jt.r,e.g=Jt.g,e.b=Jt.b,e}getStyle(e=Tn){Ke.workingToColorSpace(Jt.copy(this),e);const t=Jt.r,i=Jt.g,s=Jt.b;return e!==Tn?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(e,t,i){return this.getHSL(Fi),this.setHSL(Fi.h+e,Fi.s+t,Fi.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(Fi),e.getHSL(No);const i=Xr(Fi.h,No.h,t),s=Xr(Fi.s,No.s,t),r=Xr(Fi.l,No.l,t);return this.setHSL(i,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){const t=this.r,i=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*i+r[6]*s,this.g=r[1]*t+r[4]*i+r[7]*s,this.b=r[2]*t+r[5]*i+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const Jt=new Qe;Qe.NAMES=Qm;class _h extends hn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Zi,this.environmentIntensity=1,this.environmentRotation=new Zi,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){const t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}}const Fn=new z,pi=new z,Wl=new z,mi=new z,Os=new z,ks=new z,rf=new z,Xl=new z,ql=new z,Yl=new z,Kl=new pt,Zl=new pt,Jl=new pt;class Bn{constructor(e=new z,t=new z,i=new z){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,s){s.subVectors(i,t),Fn.subVectors(e,t),s.cross(Fn);const r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,i,s,r){Fn.subVectors(s,t),pi.subVectors(i,t),Wl.subVectors(e,t);const o=Fn.dot(Fn),a=Fn.dot(pi),l=Fn.dot(Wl),c=pi.dot(pi),h=pi.dot(Wl),u=o*c-a*a;if(u===0)return r.set(0,0,0),null;const d=1/u,f=(c*l-a*h)*d,p=(o*h-a*l)*d;return r.set(1-f-p,p,f)}static containsPoint(e,t,i,s){return this.getBarycoord(e,t,i,s,mi)===null?!1:mi.x>=0&&mi.y>=0&&mi.x+mi.y<=1}static getInterpolation(e,t,i,s,r,o,a,l){return this.getBarycoord(e,t,i,s,mi)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,mi.x),l.addScaledVector(o,mi.y),l.addScaledVector(a,mi.z),l)}static getInterpolatedAttribute(e,t,i,s,r,o){return Kl.setScalar(0),Zl.setScalar(0),Jl.setScalar(0),Kl.fromBufferAttribute(e,t),Zl.fromBufferAttribute(e,i),Jl.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(Kl,r.x),o.addScaledVector(Zl,r.y),o.addScaledVector(Jl,r.z),o}static isFrontFacing(e,t,i,s){return Fn.subVectors(i,t),pi.subVectors(e,t),Fn.cross(pi).dot(s)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,s){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,i,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Fn.subVectors(this.c,this.b),pi.subVectors(this.a,this.b),Fn.cross(pi).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return Bn.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return Bn.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,s,r){return Bn.getInterpolation(e,this.a,this.b,this.c,t,i,s,r)}containsPoint(e){return Bn.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return Bn.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){const i=this.a,s=this.b,r=this.c;let o,a;Os.subVectors(s,i),ks.subVectors(r,i),Xl.subVectors(e,i);const l=Os.dot(Xl),c=ks.dot(Xl);if(l<=0&&c<=0)return t.copy(i);ql.subVectors(e,s);const h=Os.dot(ql),u=ks.dot(ql);if(h>=0&&u<=h)return t.copy(s);const d=l*u-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return o=l/(l-h),t.copy(i).addScaledVector(Os,o);Yl.subVectors(e,r);const f=Os.dot(Yl),p=ks.dot(Yl);if(p>=0&&f<=p)return t.copy(r);const _=f*c-l*p;if(_<=0&&c>=0&&p<=0)return a=c/(c-p),t.copy(i).addScaledVector(ks,a);const m=h*p-f*u;if(m<=0&&u-h>=0&&f-p>=0)return rf.subVectors(r,s),a=(u-h)/(u-h+(f-p)),t.copy(s).addScaledVector(rf,a);const g=1/(m+_+d);return o=_*g,a=d*g,t.copy(i).addScaledVector(Os,o).addScaledVector(ks,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}}class Cs{constructor(e=new z(1/0,1/0,1/0),t=new z(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(Un.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(Un.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){const i=Un.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);const i=e.geometry;if(i!==void 0){const r=i.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Un):Un.fromBufferAttribute(r,o),Un.applyMatrix4(e.matrixWorld),this.expandByPoint(Un);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Fo.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Fo.copy(i.boundingBox)),Fo.applyMatrix4(e.matrixWorld),this.union(Fo)}const s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Un),Un.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Sr),Uo.subVectors(this.max,Sr),Bs.subVectors(e.a,Sr),zs.subVectors(e.b,Sr),Gs.subVectors(e.c,Sr),Ui.subVectors(zs,Bs),Oi.subVectors(Gs,zs),rs.subVectors(Bs,Gs);let t=[0,-Ui.z,Ui.y,0,-Oi.z,Oi.y,0,-rs.z,rs.y,Ui.z,0,-Ui.x,Oi.z,0,-Oi.x,rs.z,0,-rs.x,-Ui.y,Ui.x,0,-Oi.y,Oi.x,0,-rs.y,rs.x,0];return!jl(t,Bs,zs,Gs,Uo)||(t=[1,0,0,0,1,0,0,0,1],!jl(t,Bs,zs,Gs,Uo))?!1:(Oo.crossVectors(Ui,Oi),t=[Oo.x,Oo.y,Oo.z],jl(t,Bs,zs,Gs,Uo))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Un).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Un).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(gi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),gi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),gi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),gi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),gi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),gi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),gi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),gi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(gi),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}}const gi=[new z,new z,new z,new z,new z,new z,new z,new z],Un=new z,Fo=new Cs,Bs=new z,zs=new z,Gs=new z,Ui=new z,Oi=new z,rs=new z,Sr=new z,Uo=new z,Oo=new z,os=new z;function jl(n,e,t,i,s){for(let r=0,o=n.length-3;r<=o;r+=3){os.fromArray(n,r);const a=s.x*Math.abs(os.x)+s.y*Math.abs(os.y)+s.z*Math.abs(os.z),l=e.dot(os),c=t.dot(os),h=i.dot(os);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}const Et=new z,ko=new Be;let MS=0;class Ri extends Rs{constructor(e,t,i=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:MS++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=By,this.updateRanges=[],this.gpuType=Rn,this.version=0,this._normalizationScale=e!==void 0?ou(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[i+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)ko.fromBufferAttribute(this,t),ko.applyMatrix3(e),this.setXY(t,ko.x,ko.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)Et.fromBufferAttribute(this,t),Et.applyMatrix3(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)Et.fromBufferAttribute(this,t),Et.applyMatrix4(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)Et.fromBufferAttribute(this,t),Et.applyNormalMatrix(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)Et.fromBufferAttribute(this,t),Et.transformDirection(e),this.setXYZ(t,Et.x,Et.y,Et.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=this._denormalize(i)),i}setComponent(e,t,i){return this.normalized&&(i=this._normalize(i)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,s){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i),s=this._normalize(s)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this}setXYZW(e,t,i,s,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),i=this._normalize(i),s=this._normalize(s),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){const t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):Km(e,this.array)}_normalize(e){const t=this._normalizationScale;return t!==void 0?Math.round(e*t):Zm(e,this.array)}}class e0 extends Ri{constructor(e,t,i){super(new Uint16Array(e),t,i)}}class t0 extends Ri{constructor(e,t,i){super(new Uint32Array(e),t,i)}}class ut extends Ri{constructor(e,t,i){super(new Float32Array(e),t,i)}}const yS=new Cs,br=new z,Ql=new z;class ji{constructor(e=new z,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){const i=this.center;t!==void 0?i.copy(t):yS.setFromPoints(e).getCenter(i);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,i.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){const t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){const i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;br.subVectors(e,this.center);const t=br.lengthSq();if(t>this.radius*this.radius){const i=Math.sqrt(t),s=(i-this.radius)*.5;this.center.addScaledVector(br,s/i),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Ql.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(br.copy(e.center).add(Ql)),this.expandByPoint(br.copy(e.center).sub(Ql))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}}let SS=0;const bn=new We,ec=new hn,Hs=new z,dn=new Cs,wr=new Cs,Ht=new z;class Wt extends Rs{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:SS++}),this.uuid=mr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Gy(e)?t0:e0)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){const t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);const i=this.attributes.normal;if(i!==void 0){const r=new ke().getNormalMatrix(e);i.applyNormalMatrix(r),i.needsUpdate=!0}const s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return bn.makeRotationFromQuaternion(e),this.applyMatrix4(bn),this}rotateX(e){return bn.makeRotationX(e),this.applyMatrix4(bn),this}rotateY(e){return bn.makeRotationY(e),this.applyMatrix4(bn),this}rotateZ(e){return bn.makeRotationZ(e),this.applyMatrix4(bn),this}translate(e,t,i){return bn.makeTranslation(e,t,i),this.applyMatrix4(bn),this}scale(e,t,i){return bn.makeScale(e,t,i),this.applyMatrix4(bn),this}lookAt(e){return ec.lookAt(e),ec.updateMatrix(),this.applyMatrix4(ec.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Hs).negate(),this.translate(Hs.x,Hs.y,Hs.z),this}setFromPoints(e){const t=this.getAttribute("position");if(t===void 0){const i=[];for(let s=0,r=e.length;s<r;s++){const o=e[s];i.push(o.x,o.y,o.z||0)}this.setAttribute("position",new ut(i,3))}else{const i=Math.min(e.length,t.count);for(let s=0;s<i;s++){const r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&Ne("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Cs);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){tt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new z(-1/0,-1/0,-1/0),new z(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,s=t.length;i<s;i++){const r=t[i];dn.setFromBufferAttribute(r),this.morphTargetsRelative?(Ht.addVectors(this.boundingBox.min,dn.min),this.boundingBox.expandByPoint(Ht),Ht.addVectors(this.boundingBox.max,dn.max),this.boundingBox.expandByPoint(Ht)):(this.boundingBox.expandByPoint(dn.min),this.boundingBox.expandByPoint(dn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&tt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ji);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){tt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new z,1/0);return}if(e){const i=this.boundingSphere.center;if(dn.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){const a=t[r];wr.setFromBufferAttribute(a),this.morphTargetsRelative?(Ht.addVectors(dn.min,wr.min),dn.expandByPoint(Ht),Ht.addVectors(dn.max,wr.max),dn.expandByPoint(Ht)):(dn.expandByPoint(wr.min),dn.expandByPoint(wr.max))}dn.getCenter(i);let s=0;for(let r=0,o=e.count;r<o;r++)Ht.fromBufferAttribute(e,r),s=Math.max(s,i.distanceToSquared(Ht));if(t)for(let r=0,o=t.length;r<o;r++){const a=t[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Ht.fromBufferAttribute(a,c),l&&(Hs.fromBufferAttribute(e,c),Ht.add(Hs)),s=Math.max(s,i.distanceToSquared(Ht))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&tt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){tt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const i=t.position,s=t.normal,r=t.uv;let o=this.getAttribute("tangent");(o===void 0||o.count!==i.count)&&(o=new Ri(new Float32Array(4*i.count),4),this.setAttribute("tangent",o));const a=[],l=[],c=new Uint8Array(i.count);for(let C=0;C<i.count;C++)a[C]=new z,l[C]=new z;const h=new z,u=new z,d=new z,f=new Be,p=new Be,_=new Be,m=new z,g=new z;function M(C,R,L){c[C]=c[R]=c[L]=1,h.fromBufferAttribute(i,C),u.fromBufferAttribute(i,R),d.fromBufferAttribute(i,L),f.fromBufferAttribute(r,C),p.fromBufferAttribute(r,R),_.fromBufferAttribute(r,L),u.sub(h),d.sub(h),p.sub(f),_.sub(f);const I=1/(p.x*_.y-_.x*p.y);isFinite(I)&&(m.copy(u).multiplyScalar(_.y).addScaledVector(d,-p.y).multiplyScalar(I),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-_.x).multiplyScalar(I),a[C].add(m),a[R].add(m),a[L].add(m),l[C].add(g),l[R].add(g),l[L].add(g))}let T=this.groups;T.length===0&&(T=[{start:0,count:e.count}]);for(let C=0,R=T.length;C<R;++C){const L=T[C],I=L.start,D=L.count;for(let E=I,N=I+D;E<N;E+=3)M(e.getX(E+0),e.getX(E+1),e.getX(E+2))}const y=new z,A=new z,S=new z,v=new z;function x(C){S.fromBufferAttribute(s,C),v.copy(S);const R=a[C];y.copy(R),y.sub(S.multiplyScalar(S.dot(R))).normalize(),A.crossVectors(v,R);const I=A.dot(l[C])<0?-1:1;o.setXYZW(C,y.x,y.y,y.z,I)}for(let C=0,R=i.count;C<R;++C)c[C]&&x(C);this._transformed=!0}computeVertexNormals(){const e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==t.count)i=new Ri(new Float32Array(t.count*3),3),this.setAttribute("normal",i);else for(let d=0,f=i.count;d<f;d++)i.setXYZ(d,0,0,0);const s=new z,r=new z,o=new z,a=new z,l=new z,c=new z,h=new z,u=new z;if(e)for(let d=0,f=e.count;d<f;d+=3){const p=e.getX(d+0),_=e.getX(d+1),m=e.getX(d+2);s.fromBufferAttribute(t,p),r.fromBufferAttribute(t,_),o.fromBufferAttribute(t,m),h.subVectors(o,r),u.subVectors(s,r),h.cross(u),a.fromBufferAttribute(i,p),l.fromBufferAttribute(i,_),c.fromBufferAttribute(i,m),a.add(h),l.add(h),c.add(h),i.setXYZ(p,a.x,a.y,a.z),i.setXYZ(_,l.x,l.y,l.z),i.setXYZ(m,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)s.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),o.fromBufferAttribute(t,d+2),h.subVectors(o,r),u.subVectors(s,r),h.cross(u),i.setXYZ(d+0,h.x,h.y,h.z),i.setXYZ(d+1,h.x,h.y,h.z),i.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){const e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)Ht.fromBufferAttribute(e,t),Ht.normalize(),e.setXYZ(t,Ht.x,Ht.y,Ht.z)}toNonIndexed(){function e(a,l){const c=a.array,h=a.itemSize,u=a.normalized,d=new c.constructor(l.length*h);let f=0,p=0;for(let _=0,m=l.length;_<m;_++){a.isInterleavedBufferAttribute?f=l[_]*a.data.stride+a.offset:f=l[_]*h;for(let g=0;g<h;g++)d[p++]=c[f++]}return new Ri(d,h,u)}if(this.index===null)return Ne("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const t=new Wt,i=this.index.array,s=this.attributes;for(const a in s){const l=s[a],c=e(l,i);t.setAttribute(a,c)}const r=this.morphAttributes;for(const a in r){const l=[],c=r[a];for(let h=0,u=c.length;h<u;h++){const d=c[h],f=e(d,i);l.push(f)}t.morphAttributes[a]=l}t.morphTargetsRelative=this.morphTargetsRelative;const o=this.groups;for(let a=0,l=o.length;a<l;a++){const c=o[a];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){const e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){const l=this.parameters;for(const c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};const t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});const i=this.attributes;for(const l in i){const c=i[l];e.data.attributes[l]=c.toJSON(e.data)}const s={};let r=!1;for(const l in this.morphAttributes){const c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){const f=c[u];h.push(f.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);const o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));const a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const t={};this.name=e.name;const i=e.index;i!==null&&this.setIndex(i.clone());const s=e.attributes;for(const c in s){const h=s[c];this.setAttribute(c,h.clone(t))}const r=e.morphAttributes;for(const c in r){const h=[],u=r[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;const o=e.groups;for(let c=0,h=o.length;c<h;c++){const u=o[c];this.addGroup(u.start,u.count,u.materialIndex)}const a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());const l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}const tc=new z,bS=new z,wS=new ke;class Gi{constructor(e=new z(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,s){return this.normal.set(e,t,i),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){const s=tc.subVectors(i,t).cross(bS.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){const e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,i=!0){const s=e.delta(tc),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;const o=-(e.start.dot(this.normal)+this.constant)/r;return i===!0&&(o<0||o>1)?null:t.copy(e.start).addScaledVector(s,o)}intersectsLine(e){const t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){const i=t||wS.getNormalMatrix(e),s=this.coplanarPoint(tc).applyMatrix4(e),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}}let ES=0;class ho extends Rs{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:ES++}),this.uuid=mr(),this.name="",this.type="Material",this.blending=$r,this.side=As,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Tm,this.blendDst=Rm,this.blendEquation=Zs,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Qe(0,0,0),this.blendAlpha=0,this.depthFunc=jr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Dy,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ol,this.stencilZFail=Ol,this.stencilZPass=Ol,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(const t in e){const i=e[t];if(i===void 0){Ne(`Material: parameter '${t}' has value of undefined.`);continue}const s=this[t];if(s===void 0){Ne(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector2&&i&&i.isVector2||s&&s.isEuler&&i&&i.isEuler||s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[t]=i}}toJSON(e){const t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});const i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){const o=[];for(const a in r){const l=r[a];delete l.metadata,o.push(l)}return o}if(t){const r=s(e.textures),o=s(e.images);r.length>0&&(i.textures=r),o.length>0&&(i.images=o)}return i}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new Qe().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(i=>new Gi().fromJSON(i))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let i=e.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new Be().fromArray(i)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Be().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;const t=e.clippingPlanes;let i=null;if(t!==null){const s=t.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=t[r].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}}const vi=new z,nc=new z,Bo=new z,zo=new z;class n0{constructor(e=new z,t=new z(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,vi)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);const i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){const t=vi.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(vi.copy(this.origin).addScaledVector(this.direction,t),vi.distanceToSquared(e))}distanceSqToSegment(e,t,i,s){nc.copy(e).add(t).multiplyScalar(.5),Bo.copy(t).sub(e).normalize(),zo.copy(this.origin).sub(nc);const r=e.distanceTo(t)*.5,o=-this.direction.dot(Bo),a=zo.dot(this.direction),l=-zo.dot(Bo),c=zo.lengthSq(),h=Math.abs(1-o*o);let u,d,f,p;if(h>0)if(u=o*l-a,d=o*a-l,p=r*h,u>=0)if(d>=-p)if(d<=p){const _=1/h;u*=_,d*=_,f=u*(u+o*d+2*a)+d*(o*u+d+2*l)+c}else d=r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d<=-p?(u=Math.max(0,-(-o*r+a)),d=u>0?-r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c):d<=p?(u=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(u=Math.max(0,-(o*r+a)),d=u>0?r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c);else d=o>0?-r:r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(nc).addScaledVector(Bo,d),f}intersectSphere(e,t){if(e.radius<0)return null;vi.subVectors(e.center,this.origin);const i=vi.dot(this.direction),s=vi.dot(vi)-i*i,r=e.radius*e.radius;if(s>r)return null;const o=Math.sqrt(r-s),a=i-o,l=i+o;return l<0?null:a<0?this.at(l,t):this.at(a,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){const t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;const i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){const i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){const t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,s,r,o,a,l;const c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(i=(e.min.x-d.x)*c,s=(e.max.x-d.x)*c):(i=(e.max.x-d.x)*c,s=(e.min.x-d.x)*c),h>=0?(r=(e.min.y-d.y)*h,o=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,o=(e.min.y-d.y)*h),i>o||r>s||((r>i||isNaN(i))&&(i=r),(o<s||isNaN(s))&&(s=o),u>=0?(a=(e.min.z-d.z)*u,l=(e.max.z-d.z)*u):(a=(e.max.z-d.z)*u,l=(e.min.z-d.z)*u),i>l||a>s)||((a>i||i!==i)&&(i=a),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,t)}intersectsBox(e){return this.intersectBox(e,vi)!==null}intersectTriangle(e,t,i,s,r){const o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,u=e.x-o.x,d=e.y-o.y,f=e.z-o.z,p=t.x-o.x,_=t.y-o.y,m=t.z-o.z,g=i.x-o.x,M=i.y-o.y,T=i.z-o.z,y=Math.abs(l),A=Math.abs(c),S=Math.abs(h);let v,x,C,R,L,I,D,E,N,O,U,X;if(y>=A&&y>=S?(C=l,I=u,N=p,X=g,l>=0?(v=c,x=h,R=d,L=f,D=_,E=m,O=M,U=T):(v=h,x=c,R=f,L=d,D=m,E=_,O=T,U=M)):A>=S?(C=c,I=d,N=_,X=M,c>=0?(v=h,x=l,R=f,L=u,D=m,E=p,O=T,U=g):(v=l,x=h,R=u,L=f,D=p,E=m,O=g,U=T)):(C=h,I=f,N=m,X=T,h>=0?(v=l,x=c,R=u,L=d,D=p,E=_,O=g,U=M):(v=c,x=l,R=d,L=u,D=_,E=p,O=M,U=g)),C===0)return null;const G=v/C,W=x/C,J=1/C,he=R-G*I,Ae=L-W*I,Y=D-G*N,re=E-W*N,ye=O-G*X,Re=U-W*X,pe=ye*re-Re*Y,De=he*Re-Ae*ye,dt=Y*Ae-re*he;if(s){if(pe<0||De<0||dt<0)return null}else if((pe<0||De<0||dt<0)&&(pe>0||De>0||dt>0))return null;const Ce=pe+De+dt;if(Ce===0)return null;const K=J*(pe*I+De*N+dt*X);return(Ce>0?K<0:K>0)?null:this.at(K/Ce,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class AS extends ho{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Qe(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Zi,this.combine=Cm,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}}const of=new We,as=new n0,Go=new ji,af=new z,Ho=new z,Vo=new z,$o=new z,ic=new z,Wo=new z,lf=new z,Xo=new z;class Ut extends hn{constructor(e=new Wt,t=new AS){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){const t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){const s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){const i=this.geometry,s=i.attributes.position,r=i.morphAttributes.position,o=i.morphTargetsRelative;t.fromBufferAttribute(s,e);const a=this.morphTargetInfluences;if(r&&a){Wo.set(0,0,0);for(let l=0,c=r.length;l<c;l++){const h=a[l],u=r[l];h!==0&&(ic.fromBufferAttribute(u,e),o?Wo.addScaledVector(ic,h):Wo.addScaledVector(ic.sub(t),h))}t.add(Wo)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){const i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Go.copy(i.boundingSphere),Go.applyMatrix4(r),as.copy(e.ray).recast(e.near),!(Go.containsPoint(as.origin)===!1&&(as.intersectSphere(Go,af)===null||as.origin.distanceToSquared(af)>(e.far-e.near)**2))&&(of.copy(r).invert(),as.copy(e.ray).applyMatrix4(of),!(i.boundingBox!==null&&as.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,t,as)))}_computeIntersections(e,t,i){let s;const r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(a!==null)if(Array.isArray(o))for(let p=0,_=d.length;p<_;p++){const m=d[p],g=o[m.materialIndex],M=Math.max(m.start,f.start),T=Math.min(a.count,Math.min(m.start+m.count,f.start+f.count));for(let y=M,A=T;y<A;y+=3){const S=a.getX(y),v=a.getX(y+1),x=a.getX(y+2);s=qo(this,g,e,i,c,h,u,S,v,x),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{const p=Math.max(0,f.start),_=Math.min(a.count,f.start+f.count);for(let m=p,g=_;m<g;m+=3){const M=a.getX(m),T=a.getX(m+1),y=a.getX(m+2);s=qo(this,o,e,i,c,h,u,M,T,y),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(o))for(let p=0,_=d.length;p<_;p++){const m=d[p],g=o[m.materialIndex],M=Math.max(m.start,f.start),T=Math.min(l.count,Math.min(m.start+m.count,f.start+f.count));for(let y=M,A=T;y<A;y+=3){const S=y,v=y+1,x=y+2;s=qo(this,g,e,i,c,h,u,S,v,x),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{const p=Math.max(0,f.start),_=Math.min(l.count,f.start+f.count);for(let m=p,g=_;m<g;m+=3){const M=m,T=m+1,y=m+2;s=qo(this,o,e,i,c,h,u,M,T,y),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}}}function TS(n,e,t,i,s,r,o,a){let l;if(e.side===Ft?l=i.intersectTriangle(o,r,s,!0,a):l=i.intersectTriangle(s,r,o,e.side===As,a),l===null)return null;Xo.copy(a),Xo.applyMatrix4(n.matrixWorld);const c=t.ray.origin.distanceTo(Xo);return c<t.near||c>t.far?null:{distance:c,point:Xo.clone(),object:n}}function qo(n,e,t,i,s,r,o,a,l,c){n.getVertexPosition(a,Ho),n.getVertexPosition(l,Vo),n.getVertexPosition(c,$o);const h=TS(n,e,t,i,Ho,Vo,$o,lf);if(h){const u=new z;Bn.getBarycoord(lf,Ho,Vo,$o,u),s&&(h.uv=Bn.getInterpolatedAttribute(s,a,l,c,u,new Be)),r&&(h.uv1=Bn.getInterpolatedAttribute(r,a,l,c,u,new Be)),o&&(h.normal=Bn.getInterpolatedAttribute(o,a,l,c,u,new z),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));const d={a,b:l,c,normal:new z,materialIndex:0};Bn.getNormal(Ho,Vo,$o,d.normal),h.face=d,h.barycoord=u}return h}class Ya extends rn{constructor(e=null,t=1,i=1,s,r,o,a,l,c=_t,h=_t,u,d){super(null,o,a,l,c,h,s,r,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class io extends Ri{constructor(e,t,i,s=1){super(e,t,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){const e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}}const Vs=new We,cf=new We,Yo=[],hf=new Cs,RS=new We,Er=new Ut,Ar=new ji;class so extends Ut{constructor(e,t,i){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new io(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,RS)}computeBoundingBox(){const e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new Cs),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Vs),hf.copy(e.boundingBox).applyMatrix4(Vs),this.boundingBox.union(hf)}computeBoundingSphere(){const e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new ji),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Vs),Ar.copy(e.boundingSphere).applyMatrix4(Vs),this.boundingSphere.union(Ar)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture!==null?e.morphTexture.clone():null,this.instanceColor=e.instanceColor!==null?e.instanceColor.clone():null,this.count=e.count,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){const i=t.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,o=e*r+1;for(let a=0;a<i.length;a++)i[a]=s[o+a]}raycast(e,t){const i=this.matrixWorld,s=this.count;if(Er.geometry=this.geometry,Er.material=this.material,Er.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Ar.copy(this.boundingSphere),Ar.applyMatrix4(i),e.ray.intersectsSphere(Ar)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Vs),cf.multiplyMatrices(i,Vs),Er.matrixWorld=cf,Er.raycast(e,Yo);for(let o=0,a=Yo.length;o<a;o++){const l=Yo[o];l.instanceId=r,l.object=this,t.push(l)}Yo.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new io(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){const i=t.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new Ya(new Float32Array(s*this.count),s,this.count,tu,Rn));const r=this.morphTexture.source.data.data;let o=0;for(let c=0;c<i.length;c++)o+=i[c];const a=this.geometry.morphTargetsRelative?1:1-o,l=s*e;return r[l]=a,r.set(i,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}}const ls=new ji,CS=new Be(.5,.5),Ko=new z;class Oa{constructor(e=new Gi,t=new Gi,i=new Gi,s=new Gi,r=new Gi,o=new Gi){this.planes=[e,t,i,s,r,o]}set(e,t,i,s,r,o){const a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(i),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){const t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=Gn,i=!1){const s=this.planes,r=e.elements,o=r[0],a=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],f=r[7],p=r[8],_=r[9],m=r[10],g=r[11],M=r[12],T=r[13],y=r[14],A=r[15];if(s[0].setComponents(c-o,f-h,g-p,A-M).normalize(),s[1].setComponents(c+o,f+h,g+p,A+M).normalize(),s[2].setComponents(c+a,f+u,g+_,A+T).normalize(),s[3].setComponents(c-a,f-u,g-_,A-T).normalize(),i)s[4].setComponents(l,d,m,y).normalize(),s[5].setComponents(c-l,f-d,g-m,A-y).normalize();else if(s[4].setComponents(c-l,f-d,g-m,A-y).normalize(),t===Gn)s[5].setComponents(c+l,f+d,g+m,A+y).normalize();else if(t===Fa)s[5].setComponents(l,d,m,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),ls.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{const t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),ls.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(ls)}intersectsSprite(e){ls.center.set(0,0,0);const t=CS.distanceTo(e.center);return ls.radius=.7071067811865476+t,ls.applyMatrix4(e.matrixWorld),this.intersectsSphere(ls)}intersectsSphere(e){const t=this.planes,i=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(e){const t=this.planes;for(let i=0;i<6;i++){const s=t[i];if(Ko.x=s.normal.x>0?e.max.x:e.min.x,Ko.y=s.normal.y>0?e.max.y:e.min.y,Ko.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(Ko)<0)return!1}return!0}containsPoint(e){const t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}const uf=new We;class lu{constructor(){this.coordinateSystem=Gn,this._frustums=[],this._count=0}setFromArrayCamera(e){const t=e.cameras,i=this._frustums;for(let s=0;s<t.length;s++){const r=t[s];uf.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[s]===void 0&&(i[s]=new Oa),i[s].setFromProjectionMatrix(uf,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){const t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsObject(e))return!0;return!1}intersectsSprite(e){const t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSprite(e))return!0;return!1}intersectsSphere(e){const t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSphere(e))return!0;return!1}intersectsBox(e){const t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsBox(e))return!0;return!1}containsPoint(e){const t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;const t=this._frustums,i=e._frustums;for(let s=0;s<e._count;s++)t[s]===void 0&&(t[s]=new Oa),t[s].copy(i[s]);return this._count=e._count,this}clone(){return new lu().copy(this)}}class PS extends ho{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Qe(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}const df=new We,Mh=new n0,Zo=new ji,Jo=new z;class cu extends hn{constructor(e=new Wt,t=new PS){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){const i=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,o=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Zo.copy(i.boundingSphere),Zo.applyMatrix4(s),Zo.radius+=r,e.ray.intersectsSphere(Zo)===!1)return;df.copy(s).invert(),Mh.copy(e.ray).applyMatrix4(df);const a=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=i.index,u=i.attributes.position;if(c!==null){const d=Math.max(0,o.start),f=Math.min(c.count,o.start+o.count);for(let p=d,_=f;p<_;p++){const m=c.getX(p);Jo.fromBufferAttribute(u,m),ff(Jo,m,l,s,e,t,this)}}else{const d=Math.max(0,o.start),f=Math.min(u.count,o.start+o.count);for(let p=d,_=f;p<_;p++)Jo.fromBufferAttribute(u,p),ff(Jo,p,l,s,e,t,this)}}updateMorphTargets(){const t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){const s=t[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){const a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}}function ff(n,e,t,i,s,r,o){const a=Mh.distanceSqToPoint(n);if(a<t){const l=new z;Mh.closestPointToPoint(n,l),l.applyMatrix4(i);const c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}class i0 extends rn{constructor(e=[],t=lr,i,s,r,o,a,l,c,h){super(e,t,i,s,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}}class hr extends rn{constructor(e,t,i=ai,s,r,o,a=_t,l=_t,c,h=Ki,u=1){if(h!==Ki&&h!==Xi)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");const d={width:e,height:t,depth:u};super(d,s,r,o,a,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new au(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){const t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}}class s0 extends hr{constructor(e,t=ai,i=lr,s,r,o=_t,a=_t,l,c=Ki){const h={width:e,height:e,depth:1},u=[h,h,h,h,h,h];super(e,e,t,i,s,r,o,a,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}}class r0 extends rn{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}}class Li extends Wt{constructor(e=1,t=1,i=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:s,heightSegments:r,depthSegments:o};const a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);const l=[],c=[],h=[],u=[];let d=0,f=0;p("z","y","x",-1,-1,i,t,e,o,r,0),p("z","y","x",1,-1,i,t,-e,o,r,1),p("x","z","y",1,1,e,i,t,s,o,2),p("x","z","y",1,-1,e,i,-t,s,o,3),p("x","y","z",1,-1,e,t,i,s,r,4),p("x","y","z",-1,-1,e,t,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new ut(c,3)),this.setAttribute("normal",new ut(h,3)),this.setAttribute("uv",new ut(u,2));function p(_,m,g,M,T,y,A,S,v,x,C){const R=y/v,L=A/x,I=y/2,D=A/2,E=S/2,N=v+1,O=x+1;let U=0,X=0;const G=new z;for(let W=0;W<O;W++){const J=W*L-D;for(let he=0;he<N;he++){const Ae=he*R-I;G[_]=Ae*M,G[m]=J*T,G[g]=E,c.push(G.x,G.y,G.z),G[_]=0,G[m]=0,G[g]=S>0?1:-1,h.push(G.x,G.y,G.z),u.push(he/v),u.push(1-W/x),U+=1}}for(let W=0;W<x;W++)for(let J=0;J<v;J++){const he=d+J+N*W,Ae=d+J+N*(W+1),Y=d+(J+1)+N*(W+1),re=d+(J+1)+N*W;l.push(he,Ae,re),l.push(Ae,Y,re),X+=6}a.addGroup(f,X,C),f+=X,d+=U}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Li(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}}class hu extends Wt{constructor(e=1,t=1,i=1,s=32,r=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:s,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:l};const c=this;s=Math.floor(s),r=Math.floor(r);const h=[],u=[],d=[],f=[];let p=0;const _=[],m=i/2;let g=0;M(),o===!1&&(e>0&&T(!0),t>0&&T(!1)),this.setIndex(h),this.setAttribute("position",new ut(u,3)),this.setAttribute("normal",new ut(d,3)),this.setAttribute("uv",new ut(f,2));function M(){const y=new z,A=new z;let S=0;const v=(t-e)/i;for(let x=0;x<=r;x++){const C=[],R=x/r,L=R*(t-e)+e;for(let I=0;I<=s;I++){const D=I/s,E=D*l+a,N=Math.sin(E),O=Math.cos(E);A.x=L*N,A.y=-R*i+m,A.z=L*O,u.push(A.x,A.y,A.z),y.set(N,v,O).normalize(),d.push(y.x,y.y,y.z),f.push(D,1-R),C.push(p++)}_.push(C)}for(let x=0;x<s;x++)for(let C=0;C<r;C++){const R=_[C][x],L=_[C+1][x],I=_[C+1][x+1],D=_[C][x+1];(e>0||C!==0)&&(h.push(R,L,D),S+=3),(t>0||C!==r-1)&&(h.push(L,I,D),S+=3)}c.addGroup(g,S,0),g+=S}function T(y){const A=p,S=new Be,v=new z;let x=0;const C=y===!0?e:t,R=y===!0?1:-1;for(let I=1;I<=s;I++)u.push(0,m*R,0),d.push(0,R,0),f.push(.5,.5),p++;const L=p;for(let I=0;I<=s;I++){const E=I/s*l+a,N=Math.cos(E),O=Math.sin(E);v.x=C*O,v.y=m*R,v.z=C*N,u.push(v.x,v.y,v.z),d.push(0,R,0),S.x=N*.5+.5,S.y=O*.5*R+.5,f.push(S.x,S.y),p++}for(let I=0;I<s;I++){const D=A+I,E=L+I;y===!0?h.push(E,E+1,D):h.push(E+1,E,D),x+=3}c.addGroup(g,x,y===!0?1:2),g+=x}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new hu(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class Ka extends Wt{constructor(e=[],t=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:s};const r=[],o=[];a(s),c(i),h(),this.setAttribute("position",new ut(r,3)),this.setAttribute("normal",new ut(r.slice(),3)),this.setAttribute("uv",new ut(o,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function a(M){const T=new z,y=new z,A=new z;for(let S=0;S<t.length;S+=3)f(t[S+0],T),f(t[S+1],y),f(t[S+2],A),l(T,y,A,M)}function l(M,T,y,A){const S=A+1,v=[];for(let x=0;x<=S;x++){v[x]=[];const C=M.clone().lerp(y,x/S),R=T.clone().lerp(y,x/S),L=S-x;for(let I=0;I<=L;I++)I===0&&x===S?v[x][I]=C:v[x][I]=C.clone().lerp(R,I/L)}for(let x=0;x<S;x++)for(let C=0;C<2*(S-x)-1;C++){const R=Math.floor(C/2);C%2===0?(d(v[x][R+1]),d(v[x+1][R]),d(v[x][R])):(d(v[x][R+1]),d(v[x+1][R+1]),d(v[x+1][R]))}}function c(M){const T=new z;for(let y=0;y<r.length;y+=3)T.x=r[y+0],T.y=r[y+1],T.z=r[y+2],T.normalize().multiplyScalar(M),r[y+0]=T.x,r[y+1]=T.y,r[y+2]=T.z}function h(){const M=new z;for(let T=0;T<r.length;T+=3){M.x=r[T+0],M.y=r[T+1],M.z=r[T+2];const y=m(M)/2/Math.PI+.5,A=g(M)/Math.PI+.5;o.push(y,1-A)}p(),u()}function u(){for(let M=0;M<o.length;M+=6){const T=o[M+0],y=o[M+2],A=o[M+4],S=Math.max(T,y,A),v=Math.min(T,y,A);S>.9&&v<.1&&(T<.2&&(o[M+0]+=1),y<.2&&(o[M+2]+=1),A<.2&&(o[M+4]+=1))}}function d(M){r.push(M.x,M.y,M.z)}function f(M,T){const y=M*3;T.x=e[y+0],T.y=e[y+1],T.z=e[y+2]}function p(){const M=new z,T=new z,y=new z,A=new z,S=new Be,v=new Be,x=new Be;for(let C=0,R=0;C<r.length;C+=9,R+=6){M.set(r[C+0],r[C+1],r[C+2]),T.set(r[C+3],r[C+4],r[C+5]),y.set(r[C+6],r[C+7],r[C+8]),S.set(o[R+0],o[R+1]),v.set(o[R+2],o[R+3]),x.set(o[R+4],o[R+5]),A.copy(M).add(T).add(y).divideScalar(3);const L=m(A);_(S,R+0,M,L),_(v,R+2,T,L),_(x,R+4,y,L)}}function _(M,T,y,A){A<0&&M.x===1&&(o[T]=M.x-1),y.x===0&&y.z===0&&(o[T]=A/2/Math.PI+.5)}function m(M){return Math.atan2(M.z,-M.x)}function g(M){return Math.atan2(-M.y,Math.sqrt(M.x*M.x+M.z*M.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Ka(e.vertices,e.indices,e.radius,e.detail)}}class Za extends Ka{constructor(e=1,t=0){const i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new Za(e.radius,e.detail)}}class uu extends Ka{constructor(e=1,t=0){const i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,s,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new uu(e.radius,e.detail)}}class uo extends Wt{constructor(e=1,t=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:s};const r=e/2,o=t/2,a=Math.floor(i),l=Math.floor(s),c=a+1,h=l+1,u=e/a,d=t/l,f=[],p=[],_=[],m=[];for(let g=0;g<h;g++){const M=g*d-o;for(let T=0;T<c;T++){const y=T*u-r;p.push(y,-M,0),_.push(0,0,1),m.push(T/a),m.push(1-g/l)}}for(let g=0;g<l;g++)for(let M=0;M<a;M++){const T=M+c*g,y=M+c*(g+1),A=M+1+c*(g+1),S=M+1+c*g;f.push(T,y,S),f.push(y,A,S)}this.setIndex(f),this.setAttribute("position",new ut(p,3)),this.setAttribute("normal",new ut(_,3)),this.setAttribute("uv",new ut(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new uo(e.width,e.height,e.widthSegments,e.heightSegments)}}class fo extends Wt{constructor(e=1,t=32,i=16,s=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:s,phiLength:r,thetaStart:o,thetaLength:a},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));const l=Math.min(o+a,Math.PI);let c=0;const h=[],u=new z,d=new z,f=[],p=[],_=[],m=[];for(let g=0;g<=i;g++){const M=[],T=g/i,y=o+T*a,A=e*Math.cos(y),S=Math.sqrt(e*e-A*A);let v=0;g===0&&o===0?v=.5/t:g===i&&l===Math.PI&&(v=-.5/t);for(let x=0;x<=t;x++){const C=x/t,R=s+C*r;u.x=-S*Math.cos(R),u.y=A,u.z=S*Math.sin(R),p.push(u.x,u.y,u.z),d.copy(u).normalize(),_.push(d.x,d.y,d.z),m.push(C+v,1-T),M.push(c++)}h.push(M)}for(let g=0;g<i;g++)for(let M=0;M<t;M++){const T=h[g][M+1],y=h[g][M],A=h[g+1][M],S=h[g+1][M+1];(g!==0||o>0)&&f.push(T,y,S),(g!==i-1||l<Math.PI)&&f.push(y,A,S)}this.setIndex(f),this.setAttribute("position",new ut(p,3)),this.setAttribute("normal",new ut(_,3)),this.setAttribute("uv",new ut(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new fo(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}}function ur(n){const e={};for(const t in n){e[t]={};for(const i in n[t]){const s=n[t][i];if(pf(s))s.isRenderTargetTexture?(Ne("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=s.clone();else if(Array.isArray(s))if(pf(s[0])){const r=[];for(let o=0,a=s.length;o<a;o++)r[o]=s[o].clone();e[t][i]=r}else e[t][i]=s.slice();else e[t][i]=s}}return e}function sn(n){const e={};for(let t=0;t<n.length;t++){const i=ur(n[t]);for(const s in i)e[s]=i[s]}return e}function pf(n){return n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)}function LS(n){const e=[];for(let t=0;t<n.length;t++)e.push(n[t].clone());return e}function o0(n){const e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:Ke.workingColorSpace}const IS={clone:ur,merge:sn};var DS=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,NS=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class Xt extends ho{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=DS,this.fragmentShader=NS,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=ur(e.uniforms),this.uniformsGroups=LS(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){const t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(const s in this.uniforms){const o=this.uniforms[s].value;o&&o.isTexture?t.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[s]={type:"m4",value:o.toArray()}:t.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;const i={};for(const s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(const i in e.uniforms){const s=e.uniforms[i];switch(this.uniforms[i]={},s.type){case"t":this.uniforms[i].value=t[s.value]||null;break;case"c":this.uniforms[i].value=new Qe().setHex(s.value);break;case"v2":this.uniforms[i].value=new Be().fromArray(s.value);break;case"v3":this.uniforms[i].value=new z().fromArray(s.value);break;case"v4":this.uniforms[i].value=new pt().fromArray(s.value);break;case"m3":this.uniforms[i].value=new ke().fromArray(s.value);break;case"m4":this.uniforms[i].value=new We().fromArray(s.value);break;default:this.uniforms[i].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(const i in e.extensions)this.extensions[i]=e.extensions[i];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}}class FS extends Xt{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class US extends ho{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Ly,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}}class OS extends ho{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}}const jo=new z,Qo=new ci,Kn=new z;class a0 extends hn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new We,this.projectionMatrix=new We,this.projectionMatrixInverse=new We,this.coordinateSystem=Gn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(jo,Qo,Kn),Kn.x===1&&Kn.y===1&&Kn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(jo,Qo,Kn.set(1,1,1)).invert()}updateWorldMatrix(e,t,i=!1){super.updateWorldMatrix(e,t,i),this.matrixWorld.decompose(jo,Qo,Kn),Kn.x===1&&Kn.y===1&&Kn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(jo,Qo,Kn.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}}const ki=new z,mf=new Be,gf=new Be;class On extends a0{constructor(e=50,t=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){const t=.5*this.getFilmHeight()/e;this.fov=no*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){const e=Math.tan(Wr*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return no*2*Math.atan(Math.tan(Wr*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){ki.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(ki.x,ki.y).multiplyScalar(-e/ki.z),ki.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(ki.x,ki.y).multiplyScalar(-e/ki.z)}getViewSize(e,t){return this.getViewBounds(e,mf,gf),t.subVectors(gf,mf)}setViewOffset(e,t,i,s,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=this.near;let t=e*Math.tan(Wr*.5*this.fov)/this.zoom,i=2*t,s=this.aspect*i,r=-.5*s;const o=this.view;if(this.view!==null&&this.view.enabled){const l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*s/l,t-=o.offsetY*i/c,s*=o.width/l,i*=o.height/c}const a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}}class l0 extends a0{constructor(e=-1,t=1,i=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2;let r=i-e,o=i+e,a=s+t,l=s-t;if(this.view!==null&&this.view.enabled){const c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}}const $s=-90,Ws=1;class yh extends hn{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;const s=new On($s,Ws,e,t);s.layers=this.layers,this.add(s);const r=new On($s,Ws,e,t);r.layers=this.layers,this.add(r);const o=new On($s,Ws,e,t);o.layers=this.layers,this.add(o);const a=new On($s,Ws,e,t);a.layers=this.layers,this.add(a);const l=new On($s,Ws,e,t);l.layers=this.layers,this.add(l);const c=new On($s,Ws,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){const e=this.coordinateSystem,t=this.children.concat(),[i,s,r,o,a,l]=t;for(const c of t)this.remove(c);if(e===Gn)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===Fa)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(const c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();const{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());const[r,o,a,l,c,h]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;const _=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let m=!1;e.isWebGLRenderer===!0?m=e.state.buffers.depth.getReversed():m=e.reversedDepthBuffer,e.setRenderTarget(i,0,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(i,1,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(i,2,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(i,3,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(i,4,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),i.texture.mipmapsAutoUpdate=_,e.setRenderTarget(i,5,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(u,d,f),e.xr.enabled=p,i.texture.needsPMREMUpdate=!0}}class kS extends On{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}}function vf(n,e,t,i){const s=BS(i);switch(t){case Hm:return n*e;case tu:return n*e/s.components*s.byteLength;case nu:return n*e/s.components*s.byteLength;case Ts:return n*e*2/s.components*s.byteLength;case iu:return n*e*2/s.components*s.byteLength;case Vm:return n*e*3/s.components*s.byteLength;case Cn:return n*e*4/s.components*s.byteLength;case su:return n*e*4/s.components*s.byteLength;case da:case fa:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case pa:case ma:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case $c:case Xc:return Math.max(n,16)*Math.max(e,8)/4;case Vc:case Wc:return Math.max(n,8)*Math.max(e,8)/2;case qc:case Yc:case Zc:case Jc:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case Kc:case Ia:case jc:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case Qc:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case eh:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case th:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case nh:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case ih:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case sh:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case rh:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case oh:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case ah:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case lh:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case ch:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case hh:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case uh:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case dh:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case fh:case ph:case mh:return Math.ceil(n/4)*Math.ceil(e/4)*16;case gh:case vh:return Math.ceil(n/4)*Math.ceil(e/4)*8;case Da:case xh:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function BS(n){switch(n){case vn:case km:return{byteLength:1,components:1};case eo:case Bm:case li:return{byteLength:2,components:1};case Qh:case eu:return{byteLength:2,components:4};case ai:case jh:case Rn:return{byteLength:4,components:1};case zm:case Gm:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Jh}}));typeof window<"u"&&(window.__THREE__?Ne("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Jh);function c0(){let n=null,e=!1,t=null,i=null;function s(r,o){i=n.requestAnimationFrame(s),t(r,o)}return{start:function(){e!==!0&&t!==null&&n!==null&&(i=n.requestAnimationFrame(s),e=!0)},stop:function(){n!==null&&n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){n=r}}}function zS(n){const e=new WeakMap;function t(a,l){const c=a.array,h=a.usage,u=c.byteLength,d=n.createBuffer();n.bindBuffer(l,d),n.bufferData(l,c,h),a.onUploadCallback();let f;if(c instanceof Float32Array)f=n.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=n.HALF_FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?f=n.HALF_FLOAT:f=n.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=n.SHORT;else if(c instanceof Uint32Array)f=n.UNSIGNED_INT;else if(c instanceof Int32Array)f=n.INT;else if(c instanceof Int8Array)f=n.BYTE;else if(c instanceof Uint8Array)f=n.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:d,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:u}}function i(a,l,c){const h=l.array,u=l.updateRanges;if(n.bindBuffer(c,a),u.length===0)n.bufferSubData(c,0,h);else{u.sort((f,p)=>f.start-p.start);let d=0;for(let f=1;f<u.length;f++){const p=u[d],_=u[f];_.start<=p.start+p.count+1?p.count=Math.max(p.count,_.start+_.count-p.start):(++d,u[d]=_)}u.length=d+1;for(let f=0,p=u.length;f<p;f++){const _=u[f];n.bufferSubData(c,_.start*h.BYTES_PER_ELEMENT,h,_.start,_.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);const l=e.get(a);l&&(n.deleteBuffer(l.buffer),e.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){const h=e.get(a);(!h||h.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}const c=e.get(a);if(c===void 0)e.set(a,t(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,a,l),c.version=a.version}}return{get:s,remove:r,update:o}}var GS=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,HS=`#ifdef USE_ALPHAHASH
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
#endif`,VS=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,$S=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,WS=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,XS=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,qS=`#ifdef USE_AOMAP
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
#endif`,YS=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,KS=`#ifdef USE_BATCHING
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
#endif`,ZS=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,JS=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,jS=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,QS=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,eb=`#ifdef USE_IRIDESCENCE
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
#endif`,tb=`#ifdef USE_BUMPMAP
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
#endif`,nb=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,ib=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,sb=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,rb=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,ob=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,ab=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,lb=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,cb=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,hb=`#define PI 3.141592653589793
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
} // validated`,ub=`vec3 transformedNormal = objectNormal;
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
#endif`,db=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,fb=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,pb=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,mb=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,gb="gl_FragColor = linearToOutputTexel( gl_FragColor );",vb=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,xb=`#ifdef USE_ENVMAP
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
#endif`,_b=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Mb=`#ifdef USE_ENVMAP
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
#endif`,yb=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Sb=`#ifdef USE_ENVMAP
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
#endif`,bb=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,wb=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Eb=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Ab=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Tb=`#ifdef USE_GRADIENTMAP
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
}`,Rb=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Cb=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Pb=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Lb=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,Ib=`#ifdef USE_ENVMAP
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
#endif`,Db=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Nb=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Fb=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Ub=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Ob=`PhysicalMaterial material;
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
#endif`,kb=`uniform sampler2D dfgLUT;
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
}`,Bb=`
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
#endif`,zb=`#if defined( RE_IndirectDiffuse )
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
#endif`,Gb=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Hb=`#if NUM_LIGHT_PROBE_GRIDS > 0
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
#endif`,Vb=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,$b=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Wb=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Xb=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,qb=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Yb=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Kb=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,Zb=`#if defined( USE_POINTS_UV )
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
#endif`,Jb=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,jb=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Qb=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,ew=`#if defined( USE_MORPHCOLORS )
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
#endif`,tw=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,nw=`#ifdef USE_MORPHTARGETS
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
#endif`,iw=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,sw=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,rw=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,ow=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,aw=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,lw=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,cw=`#ifdef USE_NORMALMAP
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
#endif`,hw=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,uw=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,dw=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,fw=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,pw=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,mw=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,gw=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,vw=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,xw=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,_w=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Mw=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,yw=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Sw=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,bw=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,ww=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,Ew=`float getShadowMask() {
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
}`,Aw=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Tw=`#ifdef USE_SKINNING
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
#endif`,Rw=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Cw=`#ifdef USE_SKINNING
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
#endif`,Pw=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Lw=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Iw=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Dw=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,Nw=`#ifdef USE_TRANSMISSION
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
#endif`,Fw=`#ifdef USE_TRANSMISSION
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
#endif`,Uw=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Ow=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,kw=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Bw=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const zw=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Gw=`uniform sampler2D t2D;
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
}`,Hw=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Vw=`uniform float backgroundBlurriness;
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
}`,$w=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Ww=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Xw=`#include <common>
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
}`,qw=`#if DEPTH_PACKING == 3200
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
}`,Yw=`#define DISTANCE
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
}`,Kw=`#define DISTANCE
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
}`,Zw=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Jw=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,jw=`uniform float scale;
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
}`,Qw=`uniform vec3 diffuse;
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
}`,e1=`#include <common>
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
}`,t1=`uniform vec3 diffuse;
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
}`,n1=`#define LAMBERT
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
}`,i1=`#define LAMBERT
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
}`,s1=`#define MATCAP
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
}`,r1=`#define MATCAP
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
}`,o1=`#define NORMAL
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
}`,a1=`#define NORMAL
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
}`,l1=`#define PHONG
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
}`,c1=`#define PHONG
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
}`,h1=`#define STANDARD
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
}`,u1=`#define STANDARD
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
}`,d1=`#define TOON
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
}`,f1=`#define TOON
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
}`,p1=`uniform float size;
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
}`,m1=`uniform vec3 diffuse;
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
}`,g1=`#include <common>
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
}`,v1=`uniform vec3 color;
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
}`,x1=`uniform float rotation;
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
}`,_1=`uniform vec3 diffuse;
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
}`,$e={alphahash_fragment:GS,alphahash_pars_fragment:HS,alphamap_fragment:VS,alphamap_pars_fragment:$S,alphatest_fragment:WS,alphatest_pars_fragment:XS,aomap_fragment:qS,aomap_pars_fragment:YS,batching_pars_vertex:KS,batching_vertex:ZS,begin_vertex:JS,beginnormal_vertex:jS,bsdfs:QS,iridescence_fragment:eb,bumpmap_pars_fragment:tb,clipping_planes_fragment:nb,clipping_planes_pars_fragment:ib,clipping_planes_pars_vertex:sb,clipping_planes_vertex:rb,color_fragment:ob,color_pars_fragment:ab,color_pars_vertex:lb,color_vertex:cb,common:hb,defaultnormal_vertex:ub,displacementmap_pars_vertex:db,displacementmap_vertex:fb,emissivemap_fragment:pb,emissivemap_pars_fragment:mb,colorspace_fragment:gb,colorspace_pars_fragment:vb,envmap_fragment:xb,envmap_common_pars_fragment:_b,envmap_pars_fragment:Mb,envmap_pars_vertex:yb,envmap_physical_pars_fragment:Ib,envmap_vertex:Sb,fog_vertex:bb,fog_pars_vertex:wb,fog_fragment:Eb,fog_pars_fragment:Ab,gradientmap_pars_fragment:Tb,lightmap_pars_fragment:Rb,lights_lambert_fragment:Cb,lights_lambert_pars_fragment:Pb,lights_pars_begin:Lb,lights_toon_fragment:Db,lights_toon_pars_fragment:Nb,lights_phong_fragment:Fb,lights_phong_pars_fragment:Ub,lights_physical_fragment:Ob,lights_physical_pars_fragment:kb,lights_fragment_begin:Bb,lights_fragment_maps:zb,lights_fragment_end:Gb,lightprobes_pars_fragment:Hb,logdepthbuf_fragment:Vb,logdepthbuf_pars_fragment:$b,logdepthbuf_pars_vertex:Wb,logdepthbuf_vertex:Xb,map_fragment:qb,map_pars_fragment:Yb,map_particle_fragment:Kb,map_particle_pars_fragment:Zb,metalnessmap_fragment:Jb,metalnessmap_pars_fragment:jb,morphinstance_vertex:Qb,morphcolor_vertex:ew,morphnormal_vertex:tw,morphtarget_pars_vertex:nw,morphtarget_vertex:iw,normal_fragment_begin:sw,normal_fragment_maps:rw,normal_pars_fragment:ow,normal_pars_vertex:aw,normal_vertex:lw,normalmap_pars_fragment:cw,clearcoat_normal_fragment_begin:hw,clearcoat_normal_fragment_maps:uw,clearcoat_pars_fragment:dw,iridescence_pars_fragment:fw,opaque_fragment:pw,packing:mw,premultiplied_alpha_fragment:gw,project_vertex:vw,dithering_fragment:xw,dithering_pars_fragment:_w,roughnessmap_fragment:Mw,roughnessmap_pars_fragment:yw,shadowmap_pars_fragment:Sw,shadowmap_pars_vertex:bw,shadowmap_vertex:ww,shadowmask_pars_fragment:Ew,skinbase_vertex:Aw,skinning_pars_vertex:Tw,skinning_vertex:Rw,skinnormal_vertex:Cw,specularmap_fragment:Pw,specularmap_pars_fragment:Lw,tonemapping_fragment:Iw,tonemapping_pars_fragment:Dw,transmission_fragment:Nw,transmission_pars_fragment:Fw,uv_pars_fragment:Uw,uv_pars_vertex:Ow,uv_vertex:kw,worldpos_vertex:Bw,background_vert:zw,background_frag:Gw,backgroundCube_vert:Hw,backgroundCube_frag:Vw,cube_vert:$w,cube_frag:Ww,depth_vert:Xw,depth_frag:qw,distance_vert:Yw,distance_frag:Kw,equirect_vert:Zw,equirect_frag:Jw,linedashed_vert:jw,linedashed_frag:Qw,meshbasic_vert:e1,meshbasic_frag:t1,meshlambert_vert:n1,meshlambert_frag:i1,meshmatcap_vert:s1,meshmatcap_frag:r1,meshnormal_vert:o1,meshnormal_frag:a1,meshphong_vert:l1,meshphong_frag:c1,meshphysical_vert:h1,meshphysical_frag:u1,meshtoon_vert:d1,meshtoon_frag:f1,points_vert:p1,points_frag:m1,shadow_vert:g1,shadow_frag:v1,sprite_vert:x1,sprite_frag:_1},ve={common:{diffuse:{value:new Qe(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new ke},alphaMap:{value:null},alphaMapTransform:{value:new ke},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new ke}},envmap:{envMap:{value:null},envMapRotation:{value:new ke},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new ke}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new ke}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new ke},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new ke},normalScale:{value:new Be(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new ke},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new ke}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new ke}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new ke}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Qe(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new Qe(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new ke},alphaTest:{value:0},uvTransform:{value:new ke}},sprite:{diffuse:{value:new Qe(16777215)},opacity:{value:1},center:{value:new Be(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new ke},alphaMap:{value:null},alphaMapTransform:{value:new ke},alphaTest:{value:0}}},Qn={basic:{uniforms:sn([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.fog]),vertexShader:$e.meshbasic_vert,fragmentShader:$e.meshbasic_frag},lambert:{uniforms:sn([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Qe(0)},envMapIntensity:{value:1}}]),vertexShader:$e.meshlambert_vert,fragmentShader:$e.meshlambert_frag},phong:{uniforms:sn([ve.common,ve.specularmap,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,ve.lights,{emissive:{value:new Qe(0)},specular:{value:new Qe(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:$e.meshphong_vert,fragmentShader:$e.meshphong_frag},standard:{uniforms:sn([ve.common,ve.envmap,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.roughnessmap,ve.metalnessmap,ve.fog,ve.lights,{emissive:{value:new Qe(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:$e.meshphysical_vert,fragmentShader:$e.meshphysical_frag},toon:{uniforms:sn([ve.common,ve.aomap,ve.lightmap,ve.emissivemap,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.gradientmap,ve.fog,ve.lights,{emissive:{value:new Qe(0)}}]),vertexShader:$e.meshtoon_vert,fragmentShader:$e.meshtoon_frag},matcap:{uniforms:sn([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,ve.fog,{matcap:{value:null}}]),vertexShader:$e.meshmatcap_vert,fragmentShader:$e.meshmatcap_frag},points:{uniforms:sn([ve.points,ve.fog]),vertexShader:$e.points_vert,fragmentShader:$e.points_frag},dashed:{uniforms:sn([ve.common,ve.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:$e.linedashed_vert,fragmentShader:$e.linedashed_frag},depth:{uniforms:sn([ve.common,ve.displacementmap]),vertexShader:$e.depth_vert,fragmentShader:$e.depth_frag},normal:{uniforms:sn([ve.common,ve.bumpmap,ve.normalmap,ve.displacementmap,{opacity:{value:1}}]),vertexShader:$e.meshnormal_vert,fragmentShader:$e.meshnormal_frag},sprite:{uniforms:sn([ve.sprite,ve.fog]),vertexShader:$e.sprite_vert,fragmentShader:$e.sprite_frag},background:{uniforms:{uvTransform:{value:new ke},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:$e.background_vert,fragmentShader:$e.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new ke}},vertexShader:$e.backgroundCube_vert,fragmentShader:$e.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:$e.cube_vert,fragmentShader:$e.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:$e.equirect_vert,fragmentShader:$e.equirect_frag},distance:{uniforms:sn([ve.common,ve.displacementmap,{referencePosition:{value:new z},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:$e.distance_vert,fragmentShader:$e.distance_frag},shadow:{uniforms:sn([ve.lights,ve.fog,{color:{value:new Qe(0)},opacity:{value:1}}]),vertexShader:$e.shadow_vert,fragmentShader:$e.shadow_frag}};Qn.physical={uniforms:sn([Qn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new ke},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new ke},clearcoatNormalScale:{value:new Be(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new ke},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new ke},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new ke},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new ke},sheen:{value:0},sheenColor:{value:new Qe(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new ke},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new ke},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new ke},transmissionSamplerSize:{value:new Be},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new ke},attenuationDistance:{value:0},attenuationColor:{value:new Qe(0)},specularColor:{value:new Qe(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new ke},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new ke},anisotropyVector:{value:new Be},anisotropyMap:{value:null},anisotropyMapTransform:{value:new ke}}]),vertexShader:$e.meshphysical_vert,fragmentShader:$e.meshphysical_frag};const ea={r:0,b:0,g:0},M1=new We,h0=new ke;h0.set(-1,0,0,0,1,0,0,0,1);function y1(n,e,t,i,s,r){const o=new Qe(0);let a=s===!0?0:1,l,c,h=null,u=0,d=null;function f(M){let T=M.isScene===!0?M.background:null;if(T&&T.isTexture){const y=M.backgroundBlurriness>0;T=e.get(T,y)}return T}function p(M){let T=!1;const y=f(M);y===null?m(o,a):y&&y.isColor&&(m(y,1),T=!0);const A=n.xr.getEnvironmentBlendMode();A==="additive"?t.buffers.color.setClear(0,0,0,1,r):A==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(n.autoClear||T)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function _(M,T){const y=f(T);y&&y.isCubeTexture?(c===void 0&&(c=new Ut(new Li(1,1,1),new Xt({name:"BackgroundCubeMaterial",uniforms:ur(Qn.backgroundCube.uniforms),vertexShader:Qn.backgroundCube.vertexShader,fragmentShader:Qn.backgroundCube.fragmentShader,side:Ft,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(A,S,v){this.matrixWorld.copyPosition(v.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=y,c.material.uniforms.backgroundBlurriness.value=T.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=T.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(M1.makeRotationFromEuler(T.backgroundRotation)).transpose(),y.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(h0),c.material.toneMapped=Ke.getTransfer(y.colorSpace)!==ot,(h!==y||u!==y.version||d!==n.toneMapping)&&(c.material.needsUpdate=!0,h=y,u=y.version,d=n.toneMapping),c.layers.enableAll(),M.unshift(c,c.geometry,c.material,0,0,null)):y&&y.isTexture&&(l===void 0&&(l=new Ut(new uo(2,2),new Xt({name:"BackgroundMaterial",uniforms:ur(Qn.background.uniforms),vertexShader:Qn.background.vertexShader,fragmentShader:Qn.background.fragmentShader,side:As,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=y,l.material.uniforms.backgroundIntensity.value=T.backgroundIntensity,l.material.toneMapped=Ke.getTransfer(y.colorSpace)!==ot,y.matrixAutoUpdate===!0&&y.updateMatrix(),l.material.uniforms.uvTransform.value.copy(y.matrix),(h!==y||u!==y.version||d!==n.toneMapping)&&(l.material.needsUpdate=!0,h=y,u=y.version,d=n.toneMapping),l.layers.enableAll(),M.unshift(l,l.geometry,l.material,0,0,null))}function m(M,T){M.getRGB(ea,o0(n)),t.buffers.color.setClear(ea.r,ea.g,ea.b,T,r)}function g(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return o},setClearColor:function(M,T=1){o.set(M),a=T,m(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(M){a=M,m(o,a)},render:p,addToRenderList:_,dispose:g}}function S1(n,e){const t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},s=d(null);let r=s,o=!1;function a(L,I,D,E,N){let O=!1;const U=u(L,E,D,I);r!==U&&(r=U,c(r.object)),O=f(L,E,D,N),O&&p(L,E,D,N),N!==null&&e.update(N,n.ELEMENT_ARRAY_BUFFER),(O||o)&&(o=!1,y(L,I,D,E),N!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(N).buffer))}function l(){return n.createVertexArray()}function c(L){return n.bindVertexArray(L)}function h(L){return n.deleteVertexArray(L)}function u(L,I,D,E){const N=E.wireframe===!0;let O=i[I.id];O===void 0&&(O={},i[I.id]=O);const U=L.isInstancedMesh===!0?L.id:0;let X=O[U];X===void 0&&(X={},O[U]=X);let G=X[D.id];G===void 0&&(G={},X[D.id]=G);let W=G[N];return W===void 0&&(W=d(l()),G[N]=W),W}function d(L){const I=[],D=[],E=[];for(let N=0;N<t;N++)I[N]=0,D[N]=0,E[N]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:I,enabledAttributes:D,attributeDivisors:E,object:L,attributes:{},index:null}}function f(L,I,D,E){const N=r.attributes,O=I.attributes;let U=0;const X=D.getAttributes();for(const G in X)if(X[G].location>=0){const J=N[G];let he=O[G];if(he===void 0&&(G==="instanceMatrix"&&L.instanceMatrix&&(he=L.instanceMatrix),G==="instanceColor"&&L.instanceColor&&(he=L.instanceColor)),J===void 0||J.attribute!==he||he&&J.data!==he.data)return!0;U++}return r.attributesNum!==U||r.index!==E}function p(L,I,D,E){const N={},O=I.attributes;let U=0;const X=D.getAttributes();for(const G in X)if(X[G].location>=0){let J=O[G];J===void 0&&(G==="instanceMatrix"&&L.instanceMatrix&&(J=L.instanceMatrix),G==="instanceColor"&&L.instanceColor&&(J=L.instanceColor));const he={};he.attribute=J,J&&J.data&&(he.data=J.data),N[G]=he,U++}r.attributes=N,r.attributesNum=U,r.index=E}function _(){const L=r.newAttributes;for(let I=0,D=L.length;I<D;I++)L[I]=0}function m(L){g(L,0)}function g(L,I){const D=r.newAttributes,E=r.enabledAttributes,N=r.attributeDivisors;D[L]=1,E[L]===0&&(n.enableVertexAttribArray(L),E[L]=1),N[L]!==I&&(n.vertexAttribDivisor(L,I),N[L]=I)}function M(){const L=r.newAttributes,I=r.enabledAttributes;for(let D=0,E=I.length;D<E;D++)I[D]!==L[D]&&(n.disableVertexAttribArray(D),I[D]=0)}function T(L,I,D,E,N,O,U){U===!0?n.vertexAttribIPointer(L,I,D,N,O):n.vertexAttribPointer(L,I,D,E,N,O)}function y(L,I,D,E){_();const N=E.attributes,O=D.getAttributes(),U=I.defaultAttributeValues;for(const X in O){const G=O[X];if(G.location>=0){let W=N[X];if(W===void 0&&(X==="instanceMatrix"&&L.instanceMatrix&&(W=L.instanceMatrix),X==="instanceColor"&&L.instanceColor&&(W=L.instanceColor)),W!==void 0){const J=W.normalized,he=W.itemSize,Ae=e.get(W);if(Ae===void 0)continue;const Y=Ae.buffer,re=Ae.type,ye=Ae.bytesPerElement,Re=re===n.INT||re===n.UNSIGNED_INT||W.gpuType===jh;if(W.isInterleavedBufferAttribute){const pe=W.data,De=pe.isInterleavedBuffer===!0?pe.stride:pe.itemSize,dt=W.offset;if(pe.isInstancedInterleavedBuffer||pe.isInstancedBufferAttribute){for(let Ce=0;Ce<G.locationSize;Ce++)g(G.location+Ce,pe.meshPerAttribute);L.isInstancedMesh!==!0&&E._maxInstanceCount===void 0&&(E._maxInstanceCount=pe.meshPerAttribute*pe.count)}else for(let Ce=0;Ce<G.locationSize;Ce++)m(G.location+Ce);n.bindBuffer(n.ARRAY_BUFFER,Y);for(let Ce=0;Ce<G.locationSize;Ce++)T(G.location+Ce,he/G.locationSize,re,J,De*ye,(dt+he/G.locationSize*Ce)*ye,Re)}else{if(W.isInstancedBufferAttribute){for(let pe=0;pe<G.locationSize;pe++)g(G.location+pe,W.meshPerAttribute);L.isInstancedMesh!==!0&&E._maxInstanceCount===void 0&&(E._maxInstanceCount=W.meshPerAttribute*W.count)}else for(let pe=0;pe<G.locationSize;pe++)m(G.location+pe);n.bindBuffer(n.ARRAY_BUFFER,Y);for(let pe=0;pe<G.locationSize;pe++)T(G.location+pe,he/G.locationSize,re,J,he*ye,he/G.locationSize*pe*ye,Re)}}else if(U!==void 0){const J=U[X];if(J!==void 0)switch(J.length){case 2:n.vertexAttrib2fv(G.location,J);break;case 3:n.vertexAttrib3fv(G.location,J);break;case 4:n.vertexAttrib4fv(G.location,J);break;default:n.vertexAttrib1fv(G.location,J)}}}}M()}function A(){C();for(const L in i){const I=i[L];for(const D in I){const E=I[D];for(const N in E){const O=E[N];for(const U in O)h(O[U].object),delete O[U];delete E[N]}}delete i[L]}}function S(L){if(i[L.id]===void 0)return;const I=i[L.id];for(const D in I){const E=I[D];for(const N in E){const O=E[N];for(const U in O)h(O[U].object),delete O[U];delete E[N]}}delete i[L.id]}function v(L){for(const I in i){const D=i[I];for(const E in D){const N=D[E];if(N[L.id]===void 0)continue;const O=N[L.id];for(const U in O)h(O[U].object),delete O[U];delete N[L.id]}}}function x(L){for(const I in i){const D=i[I],E=L.isInstancedMesh===!0?L.id:0,N=D[E];if(N!==void 0){for(const O in N){const U=N[O];for(const X in U)h(U[X].object),delete U[X];delete N[O]}delete D[E],Object.keys(D).length===0&&delete i[I]}}}function C(){R(),o=!0,r!==s&&(r=s,c(r.object))}function R(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:C,resetDefaultState:R,dispose:A,releaseStatesOfGeometry:S,releaseStatesOfObject:x,releaseStatesOfProgram:v,initAttributes:_,enableAttribute:m,disableUnusedAttributes:M}}function b1(n,e,t){let i;function s(l){i=l}function r(l,c){n.drawArrays(i,l,c),t.update(c,i,1)}function o(l,c,h){h!==0&&(n.drawArraysInstanced(i,l,c,h),t.update(c,i,h))}function a(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];t.update(d,i,1)}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a}function w1(n,e,t,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){const v=e.get("EXT_texture_filter_anisotropic");s=n.getParameter(v.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(v){return!(v!==Cn&&i.convert(v)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(v){const x=v===li&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(v!==vn&&v!==Rn&&!x&&i.convert(v)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE))}function l(v){if(v==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";v="mediump"}return v==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp";const h=l(c);h!==c&&(Ne("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);const u=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.logarithmicDepthBuffer===!0&&u===!1;t.reversedDepthBuffer===!0&&u===!1&&Ne("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&u===!0&&Ne("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");const f=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=n.getParameter(n.MAX_TEXTURE_SIZE),m=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),g=n.getParameter(n.MAX_VERTEX_ATTRIBS),M=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),T=n.getParameter(n.MAX_VARYING_VECTORS),y=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),A=n.getParameter(n.MAX_SAMPLES),S=n.getParameter(n.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:f,maxVertexTextures:p,maxTextureSize:_,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:M,maxVaryings:T,maxFragmentUniforms:y,maxSamples:A,samples:S}}function E1(n){const e=this;let t=null,i=0,s=!1,r=!1;const o=new Gi,a=new ke,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){const f=u.length!==0||d||i!==0||s;return s=d,i=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){t=h(u,d,0)},this.setState=function(u,d,f){const p=u.clippingPlanes,_=u.clipIntersection,m=u.clipShadows,g=n.get(u);if(!s||p===null||p.length===0||r&&!m)r?h(null):c();else{const M=r?0:i,T=M*4;let y=g.clippingState||null;l.value=y,y=h(p,d,T,f);for(let A=0;A!==T;++A)y[A]=t[A];g.clippingState=y,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=M}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function h(u,d,f,p){const _=u!==null?u.length:0;let m=null;if(_!==0){if(m=l.value,p!==!0||m===null){const g=f+_*4,M=d.matrixWorldInverse;a.getNormalMatrix(M),(m===null||m.length<g)&&(m=new Float32Array(g));for(let T=0,y=f;T!==_;++T,y+=4)o.copy(u[T]).applyMatrix4(M,a),o.normal.toArray(m,y),m[y+3]=o.constant}l.value=m,l.needsUpdate=!0}return e.numPlanes=_,e.numIntersection=0,m}}class du extends Wn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;const i={width:e,height:e,depth:1},s=[i,i,i,i,i,i];this.texture=new i0(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;const i={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new Li(5,5,5),r=new Xt({name:"CubemapFromEquirect",uniforms:ur(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:Ft,blending:nr});r.uniforms.tEquirect.value=t;const o=new Ut(s,r),a=t.minFilter;return t.minFilter===Wi&&(t.minFilter=an),new yh(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,i=!0,s=!0){const r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,i,s);e.setRenderTarget(r)}}const xf=256,A1=3,T1=20,u0=256,d0=16,R1=3,C1=new z,P1=new Qe;class ka{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new yh(1,10,null),this._boxMesh=new Ut(new Li(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,i=.1,s=100,r={}){const{size:o=256,position:a=C1}=r,l=this._renderer;this._setSize(o);const c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);const u=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,p=l.autoClearStencil,_=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,_===null&&(e.background=l.getClearColor(P1));const m=new yh(i,s,h);return m.position.copy(a),m.update(l,e),l.autoClear=u,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=p,e.background=_,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=yf(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Mf(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(xf,Ym(e))}_fromTexture(e,t){e.mapping===lr||e.mapping===Qr?this._setSize(e.image.length===0?xf:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);const i=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(i),i}_allocateTarget(){const e=this._cubeSize,t=_f(e,!1,!1),i=Math.log2(e)-A1;for(let s=0;s<=i;s++)t.texture.mipmaps.push({width:e>>s,height:e>>s});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){const t=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==t||e&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=_f(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,i){const s=this._boxMesh,r=this._cubeCamera;s.material=i,r.renderTarget=e,r.activeMipmapLevel=t;const o=e.width>>t;e.viewport.set(0,0,o,o),r.update(this._renderer,s),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===lr||e.mapping===Qr?(this._cubemapMaterial===null&&(this._cubemapMaterial=yf()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Mf()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=L1(),this._integrationMaterial=I1());const t=this._cubeSize,i=e.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;const r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/d0);for(let o=0;o<=i;o++){const a=ka.lodToRoughness(o,i);if(o>i-R1)r.roughness.value=a,this._renderCube(e,o,this._integrationMaterial);else{const l=a>0?Math.log2(t)+.5*Math.log2(6/(u0*Math.pow(a,4)))+.5:0;s.roughness.value=a,s.lodBias.value=l,this._renderCube(e,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=D1());const i=this._blurMaterial,s=i.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._renderCube(e,0,i),s.envMap.value=e.texture,this._renderCube(r,0,i)}}function _f(n,e,t){return new du(n,{minFilter:Wi,generateMipmaps:e,type:li,colorSpace:to,depthBuffer:t})}function po(n,e,t){return new Xt({name:n,uniforms:e,vertexShader:$e.cube_vert,fragmentShader:t,side:Ft,blending:nr,depthTest:!1,depthWrite:!1})}function L1(){return po("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${u0}u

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
	`)}function I1(){return po("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:d0}},`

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
	`)}function D1(){return po("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${T1}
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
	`)}function Mf(){return po("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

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
	`)}function yf(){return po("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function N1(n){let e=new WeakMap,t=new WeakMap,i=null;function s(d,f=!1){return d==null?null:f?o(d):r(d)}function r(d){if(d&&d.isTexture){const f=d.mapping;if(f===Nl||f===Fl)if(e.has(d)){const p=e.get(d).texture;return a(p,d.mapping)}else{const p=d.image;if(p&&p.height>0){const _=new du(p.height);return _.fromEquirectangularTexture(n,d),e.set(d,_),d.addEventListener("dispose",c),a(_.texture,d.mapping)}else return null}}return d}function o(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){const f=d.mapping,p=f===Nl||f===Fl,_=f===lr||f===Qr;if(p||_){let m=t.get(d);const g=m!==void 0?m.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g)return i===null&&(i=new ka(n)),m=p?i.fromEquirectangular(d,m):i.fromCubemap(d,m),m.texture.pmremVersion=d.pmremVersion,t.set(d,m),m.texture;if(m!==void 0)return m.texture;{const M=d.image;return p&&M&&M.height>0||_&&M&&l(M)?(i===null&&(i=new ka(n)),m=p?i.fromEquirectangular(d):i.fromCubemap(d),m.texture.pmremVersion=d.pmremVersion,t.set(d,m),d.addEventListener("dispose",h),m.texture):null}}}return d}function a(d,f){return f===Nl?d.mapping=lr:f===Fl&&(d.mapping=Qr),d}function l(d){let f=0;const p=6;for(let _=0;_<p;_++)d[_]!==void 0&&f++;return f===p}function c(d){const f=d.target;f.removeEventListener("dispose",c);const p=e.get(f);p!==void 0&&(e.delete(f),p.dispose())}function h(d){const f=d.target;f.removeEventListener("dispose",h);const p=t.get(f);p!==void 0&&(t.delete(f),p.dispose())}function u(){e=new WeakMap,t=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:s,dispose:u}}function F1(n){const e={};function t(i){if(e[i]!==void 0)return e[i];const s=n.getExtension(i);return e[i]=s,s}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){const s=t(i);return s===null&&ga("WebGLRenderer: "+i+" extension not supported."),s}}}function U1(n,e,t,i){const s={},r=new WeakMap,o=new FinalizationRegistry(p=>delete s[p]);function a(p){l(p.target)}function l(p){p.index!==null&&e.remove(p.index);for(const m in p.attributes)e.remove(p.attributes[m]);p.removeEventListener("dispose",a),delete s[p.id],o.unregister(p);const _=r.get(p);_&&(e.remove(_),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,t.memory.geometries--}function c(p,_){return s[_.id]!==void 0||(_.addEventListener("dispose",a),s[_.id]=new WeakRef(_),o.register(_,_.id,_),t.memory.geometries++),_}function h(p){const _=p.attributes;for(const m in _)e.update(_[m],n.ARRAY_BUFFER)}function u(p){const _=p.index,m=p.attributes.position;let g=0;if(m===void 0)return;const M=_!==null?_.array.length:m.array.length/3-1,T=m.count>=65535?t0:e0,y=new T(Math.ceil(M/3)*6,1),A=y.array;if(_!==null){const v=_.array;g=_.version;for(let x=0,C=0;x<M;x+=3){const R=v[x+0],L=v[x+1],I=v[x+2];A[C++]=R,A[C++]=L,A[C++]=L,A[C++]=I,A[C++]=I,A[C++]=R}}else{g=m.version;for(let v=0,x=0;v<M;v+=3){const C=v+0,R=v+1,L=v+2;A[x++]=C,A[x++]=R,A[x++]=R,A[x++]=L,A[x++]=L,A[x++]=C}}y.version=g;const S=r.get(p);S&&e.remove(S),r.set(p,y)}function d(p){const _=r.get(p);if(_){const m=p.index;m!==null&&_.version<m.version&&u(p)}else u(p);return r.get(p)}function f(){for(const p in s){const _=s[p].deref();_!==void 0&&l(_)}}return{get:c,update:h,getWireframeAttribute:d,dispose:f}}function O1(n,e,t){let i;function s(u){i=u}let r,o;function a(u){r=u.type,o=u.bytesPerElement}function l(u,d){n.drawElements(i,d,r,u*o),t.update(d,i,1)}function c(u,d,f){f!==0&&(n.drawElementsInstanced(i,d,r,u*o,f),t.update(d,i,f))}function h(u,d,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,d,0,r,u,0,f);let _=0;for(let m=0;m<f;m++)_+=d[m];t.update(_,i,1)}this.setMode=s,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function k1(n){const e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,o,a){switch(t.calls++,o){case n.TRIANGLES:t.triangles+=a*(r/3);break;case n.LINES:t.lines+=a*(r/2);break;case n.LINE_STRIP:t.lines+=a*(r-1);break;case n.LINE_LOOP:t.lines+=a*r;break;case n.POINTS:t.points+=a*r;break;default:tt("WebGLInfo: Unknown draw mode:",o);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:i}}function B1(n,e,t){const i=new WeakMap,s=new pt;function r(o,a,l){const c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0;let d=i.get(a);if(d===void 0||d.count!==u){let R=function(){x.dispose(),i.delete(a),a.removeEventListener("dispose",R)};var f=R;d!==void 0&&d.texture.dispose();const p=a.morphAttributes.position!==void 0,_=a.morphAttributes.normal!==void 0,m=a.morphAttributes.color!==void 0,g=a.morphAttributes.position||[],M=a.morphAttributes.normal||[],T=a.morphAttributes.color||[];let y=0;p===!0&&(y=1),_===!0&&(y=2),m===!0&&(y=3);let A=a.attributes.position.count*y,S=1;A>e.maxTextureSize&&(S=Math.ceil(A/e.maxTextureSize),A=e.maxTextureSize);const v=new Float32Array(A*S*4*u),x=new Jm(v,A,S,u);x.type=Rn,x.needsUpdate=!0;const C=y*4;for(let L=0;L<u;L++){const I=g[L],D=M[L],E=T[L],N=A*S*4*L;for(let O=0;O<I.count;O++){const U=O*C;p===!0&&(s.fromBufferAttribute(I,O),v[N+U+0]=s.x,v[N+U+1]=s.y,v[N+U+2]=s.z,v[N+U+3]=0),_===!0&&(s.fromBufferAttribute(D,O),v[N+U+4]=s.x,v[N+U+5]=s.y,v[N+U+6]=s.z,v[N+U+7]=0),m===!0&&(s.fromBufferAttribute(E,O),v[N+U+8]=s.x,v[N+U+9]=s.y,v[N+U+10]=s.z,v[N+U+11]=E.itemSize===4?s.w:1)}}d={count:u,texture:x,size:new Be(A,S)},i.set(a,d),a.addEventListener("dispose",R)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(n,"morphTexture",o.morphTexture,t);else{let p=0;for(let m=0;m<c.length;m++)p+=c[m];const _=a.morphTargetsRelative?1:1-p;l.getUniforms().setValue(n,"morphTargetBaseInfluence",_),l.getUniforms().setValue(n,"morphTargetInfluences",c)}l.getUniforms().setValue(n,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(n,"morphTargetsTextureSize",d.size)}return{update:r}}function z1(n,e,t,i,s){let r=new WeakMap;function o(c){const h=s.render.frame,u=c.geometry,d=e.get(c,u);if(r.get(d)!==h&&(e.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,n.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,n.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){const f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function a(){r=new WeakMap}function l(c){const h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:o,dispose:a}}const G1={[Pm]:"LINEAR_TONE_MAPPING",[Lm]:"REINHARD_TONE_MAPPING",[Im]:"CINEON_TONE_MAPPING",[Dm]:"ACES_FILMIC_TONE_MAPPING",[Fm]:"AGX_TONE_MAPPING",[Um]:"NEUTRAL_TONE_MAPPING",[Nm]:"CUSTOM_TONE_MAPPING"};function H1(n,e,t,i,s,r){const o=new Wn(e,t,{type:n,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1});let a=null,l=null,c=null;const h=new Wt;h.setAttribute("position",new ut([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new ut([0,2,0,0,2,0],2));const u=new FS({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),d=new Ut(h,u),f=new l0(-1,1,1,-1,0,1);let p=null,_=null,m=!1,g,M=null,T=[],y=!1;this.setSize=function(A,S){o.setSize(A,S),a!==null&&a.setSize(A,S),l!==null&&l.setSize(A,S);for(let v=0;v<T.length;v++){const x=T[v];x.setSize&&x.setSize(A,S)}},this.setEffects=function(A){T=A,y=T.length>0&&T[0].isRenderPass===!0;const S=o.width,v=o.height;T.length>0&&a===null&&(a=new Wn(S,v,{type:li,depthBuffer:!1,stencilBuffer:!1}),l=new Wn(S,v,{type:li,depthBuffer:!1,stencilBuffer:!1}));const x=s===!0&&T.some(C=>C.needsDepthTexture===!0);x!==(o.depthTexture!==null)&&(x===!0&&c===null&&(c=new hr(S,v),r===!0&&(c.format=Xi,c.type=cr)),o.dispose(),o.depthTexture=x?c:null,o.resolveDepthBuffer=x,o.storeMultisampledDepthBuffer=x);for(let C=0;C<T.length;C++){const R=T[C];R.setSize&&R.setSize(S,v),x&&R.needsDepthTexture===!0&&R.setDepthTexture&&R.setDepthTexture(c)}},this.begin=function(A,S){if(m||A.toneMapping===Ai&&T.length===0)return!1;if(M=S,S!==null){const v=S.width,x=S.height;(o.width!==v||o.height!==x)&&this.setSize(v,x)}return y===!1&&A.setRenderTarget(o),g=A.toneMapping,A.toneMapping=Ai,!0},this.hasRenderPass=function(){return y},this.end=function(A,S){A.toneMapping=g,m=!0;let v=o,x=a;for(let C=0;C<T.length;C++){const R=T[C];R.enabled!==!1&&(R.render(A,x,v,S),R.needsSwap!==!1&&(v=x,x=x===a?l:a))}if(p!==A.outputColorSpace||_!==A.toneMapping){p=A.outputColorSpace,_=A.toneMapping,u.defines={},Ke.getTransfer(p)===ot&&(u.defines.SRGB_TRANSFER="");const C=G1[_];C&&(u.defines[C]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=v.texture,A.setRenderTarget(M),A.render(d,f),M=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),h.dispose(),u.dispose()}}const f0=new rn,p0=new hr(1,1),m0=new s0(1),g0=new Jm,v0=new dS,x0=new i0,Sf=[],bf=[],wf=new Float32Array(16),Ef=new Float32Array(9),Af=new Float32Array(4);function gr(n,e,t){const i=n[0];if(i<=0||i>0)return n;const s=e*t;let r=Sf[s];if(r===void 0&&(r=new Float32Array(s),Sf[s]=r),e!==0){i.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,n[o].toArray(r,a)}return r}function Ot(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function kt(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function Ja(n,e){let t=bf[e];t===void 0&&(t=new Int32Array(e),bf[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function V1(n,e){const t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function $1(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ot(t,e))return;n.uniform2fv(this.addr,e),kt(t,e)}}function W1(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Ot(t,e))return;n.uniform3fv(this.addr,e),kt(t,e)}}function X1(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ot(t,e))return;n.uniform4fv(this.addr,e),kt(t,e)}}function q1(n,e){const t=this.cache,i=e.elements;if(i===void 0){if(Ot(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),kt(t,e)}else{if(Ot(t,i))return;Af.set(i),n.uniformMatrix2fv(this.addr,!1,Af),kt(t,i)}}function Y1(n,e){const t=this.cache,i=e.elements;if(i===void 0){if(Ot(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),kt(t,e)}else{if(Ot(t,i))return;Ef.set(i),n.uniformMatrix3fv(this.addr,!1,Ef),kt(t,i)}}function K1(n,e){const t=this.cache,i=e.elements;if(i===void 0){if(Ot(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),kt(t,e)}else{if(Ot(t,i))return;wf.set(i),n.uniformMatrix4fv(this.addr,!1,wf),kt(t,i)}}function Z1(n,e){const t=this.cache;t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function J1(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ot(t,e))return;n.uniform2iv(this.addr,e),kt(t,e)}}function j1(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ot(t,e))return;n.uniform3iv(this.addr,e),kt(t,e)}}function Q1(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ot(t,e))return;n.uniform4iv(this.addr,e),kt(t,e)}}function eE(n,e){const t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function tE(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ot(t,e))return;n.uniform2uiv(this.addr,e),kt(t,e)}}function nE(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ot(t,e))return;n.uniform3uiv(this.addr,e),kt(t,e)}}function iE(n,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ot(t,e))return;n.uniform4uiv(this.addr,e),kt(t,e)}}function ja(n){return n.version===0&&(n.compareFunction=Xm,n.needsUpdate=!0),n}function sE(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_2D_SHADOW?r=ja(p0):r=f0,t.setTexture2D(e||r,s)}function rE(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture3D(e||v0,s)}function oE(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s);let r;this.type===n.SAMPLER_CUBE_SHADOW?r=ja(m0):r=x0,t.setTextureCube(e||r,s)}function aE(n,e,t){const i=this.cache,s=t.allocateTextureUnit();i[0]!==s&&(n.uniform1i(this.addr,s),i[0]=s),t.setTexture2DArray(e||g0,s)}function lE(n){switch(n){case 5126:return V1;case 35664:return $1;case 35665:return W1;case 35666:return X1;case 35674:return q1;case 35675:return Y1;case 35676:return K1;case 5124:case 35670:return Z1;case 35667:case 35671:return J1;case 35668:case 35672:return j1;case 35669:case 35673:return Q1;case 5125:return eE;case 36294:return tE;case 36295:return nE;case 36296:return iE;case 35678:case 36198:case 36298:case 36306:case 35682:return sE;case 35679:case 36299:case 36307:return rE;case 35680:case 36300:case 36308:case 36293:return oE;case 36289:case 36303:case 36311:case 36292:return aE}}function cE(n,e){n.uniform1fv(this.addr,e)}function hE(n,e){const t=gr(e,this.size,2);n.uniform2fv(this.addr,t)}function uE(n,e){const t=gr(e,this.size,3);n.uniform3fv(this.addr,t)}function dE(n,e){const t=gr(e,this.size,4);n.uniform4fv(this.addr,t)}function fE(n,e){const t=gr(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function pE(n,e){const t=gr(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function mE(n,e){const t=gr(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function gE(n,e){n.uniform1iv(this.addr,e)}function vE(n,e){n.uniform2iv(this.addr,e)}function xE(n,e){n.uniform3iv(this.addr,e)}function _E(n,e){n.uniform4iv(this.addr,e)}function ME(n,e){n.uniform1uiv(this.addr,e)}function yE(n,e){n.uniform2uiv(this.addr,e)}function SE(n,e){n.uniform3uiv(this.addr,e)}function bE(n,e){n.uniform4uiv(this.addr,e)}function wE(n,e,t){const i=this.cache,s=e.length,r=Ja(t,s);Ot(i,r)||(n.uniform1iv(this.addr,r),kt(i,r));let o;this.type===n.SAMPLER_2D_SHADOW?o=ja(p0):o=f0;for(let a=0;a!==s;++a)t.setTexture2D(e[a]||o,r[a])}function EE(n,e,t){const i=this.cache,s=e.length,r=Ja(t,s);Ot(i,r)||(n.uniform1iv(this.addr,r),kt(i,r));for(let o=0;o!==s;++o)t.setTexture3D(e[o]||v0,r[o])}function AE(n,e,t){const i=this.cache,s=e.length,r=Ja(t,s);Ot(i,r)||(n.uniform1iv(this.addr,r),kt(i,r));let o;this.type===n.SAMPLER_CUBE_SHADOW?o=ja(m0):o=x0;for(let a=0;a!==s;++a)t.setTextureCube(e[a]||o,r[a])}function TE(n,e,t){const i=this.cache,s=e.length,r=Ja(t,s);Ot(i,r)||(n.uniform1iv(this.addr,r),kt(i,r));for(let o=0;o!==s;++o)t.setTexture2DArray(e[o]||g0,r[o])}function RE(n){switch(n){case 5126:return cE;case 35664:return hE;case 35665:return uE;case 35666:return dE;case 35674:return fE;case 35675:return pE;case 35676:return mE;case 5124:case 35670:return gE;case 35667:case 35671:return vE;case 35668:case 35672:return xE;case 35669:case 35673:return _E;case 5125:return ME;case 36294:return yE;case 36295:return SE;case 36296:return bE;case 35678:case 36198:case 36298:case 36306:case 35682:return wE;case 35679:case 36299:case 36307:return EE;case 35680:case 36300:case 36308:case 36293:return AE;case 36289:case 36303:case 36311:case 36292:return TE}}class CE{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=lE(t.type)}}class PE{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=RE(t.type)}}class LE{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){const s=this.seq;for(let r=0,o=s.length;r!==o;++r){const a=s[r];a.setValue(e,t[a.id],i)}}}const sc=/(\w+)(\])?(\[|\.)?/g;function Tf(n,e){n.seq.push(e),n.map[e.id]=e}function IE(n,e,t){const i=n.name,s=i.length;for(sc.lastIndex=0;;){const r=sc.exec(i),o=sc.lastIndex;let a=r[1];const l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===s){Tf(t,c===void 0?new CE(a,n,e):new PE(a,n,e));break}else{let u=t.map[a];u===void 0&&(u=new LE(a),Tf(t,u)),t=u}}}class va{constructor(e,t){this.seq=[],this.map={};const i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let o=0;o<i;++o){const a=e.getActiveUniform(t,o),l=e.getUniformLocation(t,a.name);IE(a,l,this)}const s=[],r=[];for(const o of this.seq)o.type===e.SAMPLER_2D_SHADOW||o.type===e.SAMPLER_CUBE_SHADOW||o.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(o):r.push(o);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,i,s){const r=this.map[t];r!==void 0&&r.setValue(e,i,s)}setOptional(e,t,i){const s=t[i];s!==void 0&&this.setValue(e,i,s)}static upload(e,t,i,s){for(let r=0,o=t.length;r!==o;++r){const a=t[r],l=i[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,s)}}static seqWithValue(e,t){const i=[];for(let s=0,r=e.length;s!==r;++s){const o=e[s];o.id in t&&i.push(o)}return i}}function Rf(n,e,t){const i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}const DE=37297;let NE=0;function FE(n,e){const t=n.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=s;o<r;o++){const a=o+1;i.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return i.join(`
`)}const Cf=new ke;function UE(n){Ke._getMatrix(Cf,Ke.workingColorSpace,n);const e=`mat3( ${Cf.elements.map(t=>t.toFixed(4))} )`;switch(Ke.getTransfer(n)){case Na:return[e,"LinearTransferOETF"];case ot:return[e,"sRGBTransferOETF"];default:return Ne("WebGLProgram: Unsupported color space: ",n),[e,"LinearTransferOETF"]}}function Pf(n,e,t){const i=n.getShaderParameter(e,n.COMPILE_STATUS),r=(n.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";const o=/ERROR: 0:(\d+)/.exec(r);if(o){const a=parseInt(o[1]);return t.toUpperCase()+`

`+r+`

`+FE(n.getShaderSource(e),a)}else return r}function OE(n,e){const t=UE(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}const kE={[Pm]:"Linear",[Lm]:"Reinhard",[Im]:"Cineon",[Dm]:"ACESFilmic",[Fm]:"AgX",[Um]:"Neutral",[Nm]:"Custom"};function BE(n,e){const t=kE[e];return t===void 0?(Ne("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+n+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}const ta=new z;function zE(){Ke.getLuminanceCoefficients(ta);const n=ta.x.toFixed(4),e=ta.y.toFixed(4),t=ta.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function GE(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Dr).join(`
`)}function HE(n){const e=[];for(const t in n){const i=n[t];i!==!1&&e.push("#define "+t+" "+i)}return e.join(`
`)}function VE(n,e){const t={},i=n.getProgramParameter(e,n.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){const r=n.getActiveAttrib(e,s),o=r.name;let a=1;r.type===n.FLOAT_MAT2&&(a=2),r.type===n.FLOAT_MAT3&&(a=3),r.type===n.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:n.getAttribLocation(e,o),locationSize:a}}return t}function Dr(n){return n!==""}function Lf(n,e){const t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function If(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}const $E=/^[ \t]*#include +<([\w\d./]+)>/gm;function Sh(n){return n.replace($E,WE)}function WE(n,e){const t=$e[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return Sh(t)}const XE=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Df(n){return n.replace(XE,qE)}function qE(n,e,t,i){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Nf(n){let e=`precision ${n.precision} float;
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
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}const YE={[ua]:"SHADOWMAP_TYPE_PCF",[Ir]:"SHADOWMAP_TYPE_VSM"};function KE(n){return YE[n.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}const ZE={[Qr]:"ENVMAP_MODE_REFRACTION"};function JE(n){return n.envMap===!1?"ENVMAP_MODE_REFLECTION":ZE[n.envMapMode]||"ENVMAP_MODE_REFLECTION"}const jE={[Cm]:"ENVMAP_BLENDING_MULTIPLY",[Ry]:"ENVMAP_BLENDING_MIX",[Cy]:"ENVMAP_BLENDING_ADD"};function QE(n){return n.envMap===!1?"ENVMAP_BLENDING_NONE":jE[n.combine]||"ENVMAP_BLENDING_NONE"}function eA(n,e,t,i){const s=n.getContext(),r=t.defines;let o=t.vertexShader,a=t.fragmentShader;const l=KE(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=JE(t),u=QE(t),d=GE(t),f=HE(r),p=s.createProgram();let _,m,g=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(_=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Dr).join(`
`),_.length>0&&(_+=`
`),m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Dr).join(`
`),m.length>0&&(m+=`
`)):(_=[Nf(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Dr).join(`
`),m=[Nf(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Ai?"#define TONE_MAPPING":"",t.toneMapping!==Ai?$e.tonemapping_pars_fragment:"",t.toneMapping!==Ai?BE("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",$e.colorspace_pars_fragment,OE("linearToOutputTexel",t.outputColorSpace),zE(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Dr).join(`
`)),o=Sh(o),o=Lf(o,t),o=If(o,t),a=Sh(a),a=Lf(a,t),a=If(a,t),o=Df(o),a=Df(a),t.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,_=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+_,m=["#define varying in",t.glslVersion===$d?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===$d?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);const M=g+_+o,T=g+m+a,y=Rf(s,s.VERTEX_SHADER,M),A=Rf(s,s.FRAGMENT_SHADER,T);s.attachShader(p,y),s.attachShader(p,A),t.index0AttributeName!==void 0?s.bindAttribLocation(p,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(p,0,"position"),s.linkProgram(p);function S(R){if(n.debug.checkShaderErrors){const L=s.getProgramInfoLog(p)||"",I=s.getShaderInfoLog(y)||"",D=s.getShaderInfoLog(A)||"",E=L.trim(),N=I.trim(),O=D.trim();let U=!0,X=!0;if(s.getProgramParameter(p,s.LINK_STATUS)===!1)if(U=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(s,p,y,A);else{const G=Pf(s,y,"vertex"),W=Pf(s,A,"fragment");tt("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(p,s.VALIDATE_STATUS)+`

Material Name: `+R.name+`
Material Type: `+R.type+`

Program Info Log: `+E+`
`+G+`
`+W)}else E!==""?Ne("WebGLProgram: Program Info Log:",E):(N===""||O==="")&&(X=!1);X&&(R.diagnostics={runnable:U,programLog:E,vertexShader:{log:N,prefix:_},fragmentShader:{log:O,prefix:m}})}s.deleteShader(y),s.deleteShader(A),v=new va(s,p),x=VE(s,p)}let v;this.getUniforms=function(){return v===void 0&&S(this),v};let x;this.getAttributes=function(){return x===void 0&&S(this),x};let C=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return C===!1&&(C=s.getProgramParameter(p,DE)),C},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(p),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=NE++,this.cacheKey=e,this.usedTimes=1,this.program=p,this.vertexShader=y,this.fragmentShader=A,this}let tA=0;class nA{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,i){const s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(i)===!1&&(s.add(i),i.usedTimes++),this}remove(e){const t=this.materialCache.get(e);for(const i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){const t=this.materialCache;let i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){const t=this.shaderCache;let i=t.get(e);return i===void 0&&(i=new iA(e),t.set(e,i)),i}}class iA{constructor(e){this.id=tA++,this.code=e,this.usedTimes=0}}function sA(n){return n===Ts||n===Ia||n===Da}function rA(n,e,t,i,s,r){const o=new jm,a=new nA,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(v){return l.add(v),v===0?"uv":`uv${v}`}function p(v,x,C,R,L,I){const D=R.fog,E=L.geometry,N=v.isMeshStandardMaterial||v.isMeshLambertMaterial||v.isMeshPhongMaterial?R.environment:null,O=v.isMeshStandardMaterial||v.isMeshLambertMaterial&&!v.envMap||v.isMeshPhongMaterial&&!v.envMap,U=e.get(v.envMap||N,O),X=d[v.type];let G=i.precision;v.precision!==null&&(G=i.getMaxPrecision(v.precision),G!==v.precision&&Ne("WebGLProgram.getParameters:",v.precision,"not supported, using",G,"instead."));const W=E.morphAttributes.position||E.morphAttributes.normal||E.morphAttributes.color,J=W!==void 0?W.length:0;let he=0;E.morphAttributes.position!==void 0&&(he=1),E.morphAttributes.normal!==void 0&&(he=2),E.morphAttributes.color!==void 0&&(he=3);let Ae,Y,re,ye;if(X){const ge=Qn[X];Ae=ge.vertexShader,Y=ge.fragmentShader}else{Ae=v.vertexShader,Y=v.fragmentShader;const ge=a.getVertexShaderStage(v),st=a.getFragmentShaderStage(v);a.update(v,ge,st),re=ge.id,ye=st.id}const Re=n.getRenderTarget(),pe=n.state.buffers.depth.getReversed(),De=L.isInstancedMesh===!0,dt=L.isBatchedMesh===!0,Ce=!!v.map,K=!!v.matcap,Me=!!U,be=Me&&U.isPMREMTexture===!0,Xe=!!v.aoMap,it=!!v.lightMap,Pt=!!v.bumpMap&&v.wireframe===!1,at=!!v.normalMap,qn=!!v.displacementMap,Bt=!!v.emissiveMap,xn=!!v.metalnessMap,_n=!!v.roughnessMap,Mn=v.anisotropy>0,B=v.clearcoat>0,yn=v.diffuseRoughness>0,mt=v.dispersion>0,gt=v.retroreflectivity>0,me=v.iridescence>0,Lt=v.sheen>0,Ie=v.transmission>0,Fe=Mn&&!!v.anisotropyMap,P=B&&!!v.clearcoatMap,b=B&&!!v.clearcoatNormalMap,V=B&&!!v.clearcoatRoughnessMap,ne=yn&&!!v.diffuseRoughnessMap,te=me&&!!v.iridescenceMap,oe=me&&!!v.iridescenceThicknessMap,de=Lt&&!!v.sheenColorMap,j=Lt&&!!v.sheenRoughnessMap,Q=!!v.specularMap,le=!!v.specularColorMap,F=!!v.specularIntensityMap,ee=Ie&&!!v.transmissionMap,Z=Ie&&!!v.thicknessMap,ce=!!v.gradientMap,se=!!v.alphaMap,ae=v.alphaTest>0,Pe=!!v.alphaHash,Ve=!!v.extensions;let ie=Ai;v.toneMapped&&(Re===null||Re.isXRRenderTarget===!0)&&(ie=n.toneMapping);const Le=be?U.isCompressedCubeTexture?U.image[0].mipmaps:U.mipmaps:null,ze={shaderID:X,shaderType:v.type,shaderName:v.name,vertexShader:Ae,fragmentShader:Y,defines:v.defines,customVertexShaderID:re,customFragmentShaderID:ye,isRawShaderMaterial:v.isRawShaderMaterial===!0,glslVersion:v.glslVersion,precision:G,batching:dt,batchingColor:dt&&L._colorsTexture!==null,instancing:De,instancingColor:De&&L.instanceColor!==null,instancingMorph:De&&L.morphTexture!==null,outputColorSpace:Re===null?n.outputColorSpace:Re.isXRRenderTarget===!0?Re.texture.colorSpace:Ke.workingColorSpace,alphaToCoverage:!!v.alphaToCoverage,map:Ce,matcap:K,envMap:Me,envMapMode:Me&&U.mapping,envMapPMREM:be,envMapMaxLod:be?Le.length-1:null,envMapSize:be?Le[0].width:null,aoMap:Xe,lightMap:it,bumpMap:Pt,normalMap:at,displacementMap:qn,emissiveMap:Bt,normalMapObjectSpace:at&&v.normalMapType===Iy,normalMapTangentSpace:at&&v.normalMapType===Vd,packedNormalMap:at&&v.normalMapType===Vd&&sA(v.normalMap.format),metalnessMap:xn,roughnessMap:_n,anisotropy:Mn,anisotropyMap:Fe,clearcoat:B,clearcoatMap:P,clearcoatNormalMap:b,clearcoatRoughnessMap:V,diffuseRoughness:yn,diffuseRoughnessMap:ne,dispersion:mt,retroreflection:gt,iridescence:me,iridescenceMap:te,iridescenceThicknessMap:oe,sheen:Lt,sheenColorMap:de,sheenRoughnessMap:j,specularMap:Q,specularColorMap:le,specularIntensityMap:F,transmission:Ie,transmissionMap:ee,thicknessMap:Z,gradientMap:ce,opaque:v.transparent===!1&&v.blending===$r&&v.alphaToCoverage===!1,alphaMap:se,alphaTest:ae,alphaHash:Pe,combine:v.combine,mapUv:Ce&&f(v.map.channel),aoMapUv:Xe&&f(v.aoMap.channel),lightMapUv:it&&f(v.lightMap.channel),bumpMapUv:Pt&&f(v.bumpMap.channel),normalMapUv:at&&f(v.normalMap.channel),displacementMapUv:qn&&f(v.displacementMap.channel),emissiveMapUv:Bt&&f(v.emissiveMap.channel),metalnessMapUv:xn&&f(v.metalnessMap.channel),roughnessMapUv:_n&&f(v.roughnessMap.channel),anisotropyMapUv:Fe&&f(v.anisotropyMap.channel),clearcoatMapUv:P&&f(v.clearcoatMap.channel),clearcoatNormalMapUv:b&&f(v.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:V&&f(v.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:ne&&f(v.diffuseRoughnessMap.channel),iridescenceMapUv:te&&f(v.iridescenceMap.channel),iridescenceThicknessMapUv:oe&&f(v.iridescenceThicknessMap.channel),sheenColorMapUv:de&&f(v.sheenColorMap.channel),sheenRoughnessMapUv:j&&f(v.sheenRoughnessMap.channel),specularMapUv:Q&&f(v.specularMap.channel),specularColorMapUv:le&&f(v.specularColorMap.channel),specularIntensityMapUv:F&&f(v.specularIntensityMap.channel),transmissionMapUv:ee&&f(v.transmissionMap.channel),thicknessMapUv:Z&&f(v.thicknessMap.channel),alphaMapUv:se&&f(v.alphaMap.channel),vertexTangents:!!E.attributes.tangent&&(at||Mn),vertexNormals:!!E.attributes.normal,vertexColors:v.vertexColors,vertexAlphas:v.vertexColors===!0&&!!E.attributes.color&&E.attributes.color.itemSize===4,pointsUvs:L.isPoints===!0&&!!E.attributes.uv&&(Ce||se),fog:!!D,useFog:v.fog===!0,fogExp2:!!D&&D.isFogExp2,flatShading:v.wireframe===!1&&(v.flatShading===!0||E.attributes.normal===void 0&&at===!1&&(v.isMeshLambertMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isMeshPhysicalMaterial)),sizeAttenuation:v.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:pe,skinning:L.isSkinnedMesh===!0,hasPositionAttribute:E.attributes.position!==void 0,morphTargets:E.morphAttributes.position!==void 0,morphNormals:E.morphAttributes.normal!==void 0,morphColors:E.morphAttributes.color!==void 0,morphTargetsCount:J,morphTextureStride:he,numSunLights:x.sun.length,numDirLights:x.directional.length,numPointLights:x.point.length,numSpotLights:x.spot.length,numSpotLightMaps:x.spotLightMap.length,numRectAreaLights:x.rectArea.length,numHemiLights:x.hemi.length,numSunLightShadows:x.sunShadowMap.length,numDirLightShadows:x.directionalShadowMap.length,numPointLightShadows:x.pointShadowMap.length,numSpotLightShadows:x.spotShadowMap.length,numSpotLightShadowsWithMaps:x.numSpotLightShadowsWithMaps,numLightProbes:x.numLightProbes,numLightProbeGrids:I.filter(ge=>ge.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:v.dithering,shadowMapEnabled:n.shadowMap.enabled&&C.length>0,shadowMapType:n.shadowMap.type,toneMapping:ie,decodeVideoTexture:Ce&&v.map.isVideoTexture===!0&&Ke.getTransfer(v.map.colorSpace)===ot,decodeVideoTextureEmissive:Bt&&v.emissiveMap.isVideoTexture===!0&&Ke.getTransfer(v.emissiveMap.colorSpace)===ot,premultipliedAlpha:v.premultipliedAlpha,doubleSided:v.side===ii,flipSided:v.side===Ft,useDepthPacking:v.depthPacking>=0,depthPacking:v.depthPacking||0,index0AttributeName:v.index0AttributeName,extensionClipCullDistance:Ve&&v.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ve&&v.extensions.multiDraw===!0||dt)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:v.customProgramCacheKey()};return ze.vertexUv1s=l.has(1),ze.vertexUv2s=l.has(2),ze.vertexUv3s=l.has(3),l.clear(),ze}function _(v){const x=[];if(v.shaderID?x.push(v.shaderID):(x.push(v.customVertexShaderID),x.push(v.customFragmentShaderID)),v.defines!==void 0)for(const C in v.defines)x.push(C),x.push(v.defines[C]);return v.isRawShaderMaterial===!1&&(m(x,v),g(x,v),x.push(n.outputColorSpace)),x.push(v.customProgramCacheKey),x.join()}function m(v,x){v.push(x.precision),v.push(x.outputColorSpace),v.push(x.envMapMode),v.push(x.envMapPMREM),v.push(x.envMapMaxLod),v.push(x.envMapSize),v.push(x.mapUv),v.push(x.alphaMapUv),v.push(x.lightMapUv),v.push(x.aoMapUv),v.push(x.bumpMapUv),v.push(x.normalMapUv),v.push(x.displacementMapUv),v.push(x.emissiveMapUv),v.push(x.metalnessMapUv),v.push(x.roughnessMapUv),v.push(x.anisotropyMapUv),v.push(x.clearcoatMapUv),v.push(x.clearcoatNormalMapUv),v.push(x.clearcoatRoughnessMapUv),v.push(x.diffuseRoughnessMapUv),v.push(x.iridescenceMapUv),v.push(x.iridescenceThicknessMapUv),v.push(x.sheenColorMapUv),v.push(x.sheenRoughnessMapUv),v.push(x.specularMapUv),v.push(x.specularColorMapUv),v.push(x.specularIntensityMapUv),v.push(x.transmissionMapUv),v.push(x.thicknessMapUv),v.push(x.combine),v.push(x.fogExp2),v.push(x.sizeAttenuation),v.push(x.morphTargetsCount),v.push(x.numSunLights),v.push(x.numDirLights),v.push(x.numPointLights),v.push(x.numSpotLights),v.push(x.numSpotLightMaps),v.push(x.numHemiLights),v.push(x.numRectAreaLights),v.push(x.numSunLightShadows),v.push(x.numDirLightShadows),v.push(x.numPointLightShadows),v.push(x.numSpotLightShadows),v.push(x.numSpotLightShadowsWithMaps),v.push(x.numLightProbes),v.push(x.numLightProbeGrids),v.push(x.shadowMapType),v.push(x.toneMapping),v.push(x.numClippingPlanes),v.push(x.numClipIntersection),v.push(x.depthPacking)}function g(v,x){o.disableAll(),x.instancing&&o.enable(0),x.instancingColor&&o.enable(1),x.instancingMorph&&o.enable(2),x.matcap&&o.enable(3),x.envMap&&o.enable(4),x.normalMapObjectSpace&&o.enable(5),x.normalMapTangentSpace&&o.enable(6),x.clearcoat&&o.enable(7),x.iridescence&&o.enable(8),x.alphaTest&&o.enable(9),x.vertexColors&&o.enable(10),x.vertexAlphas&&o.enable(11),x.vertexUv1s&&o.enable(12),x.vertexUv2s&&o.enable(13),x.vertexUv3s&&o.enable(14),x.vertexTangents&&o.enable(15),x.anisotropy&&o.enable(16),x.alphaHash&&o.enable(17),x.batching&&o.enable(18),x.dispersion&&o.enable(19),x.retroreflection&&o.enable(24),x.diffuseRoughness&&o.enable(25),x.batchingColor&&o.enable(20),x.gradientMap&&o.enable(21),x.packedNormalMap&&o.enable(22),x.vertexNormals&&o.enable(23),v.push(o.mask),o.disableAll(),x.fog&&o.enable(0),x.useFog&&o.enable(1),x.flatShading&&o.enable(2),x.logarithmicDepthBuffer&&o.enable(3),x.reversedDepthBuffer&&o.enable(4),x.skinning&&o.enable(5),x.morphTargets&&o.enable(6),x.morphNormals&&o.enable(7),x.morphColors&&o.enable(8),x.premultipliedAlpha&&o.enable(9),x.shadowMapEnabled&&o.enable(10),x.doubleSided&&o.enable(11),x.flipSided&&o.enable(12),x.useDepthPacking&&o.enable(13),x.dithering&&o.enable(14),x.transmission&&o.enable(15),x.sheen&&o.enable(16),x.opaque&&o.enable(17),x.pointsUvs&&o.enable(18),x.decodeVideoTexture&&o.enable(19),x.decodeVideoTextureEmissive&&o.enable(20),x.alphaToCoverage&&o.enable(21),x.numLightProbeGrids>0&&o.enable(22),x.hasPositionAttribute&&o.enable(23),v.push(o.mask)}function M(v){const x=d[v.type];let C;if(x){const R=Qn[x];C=IS.clone(R.uniforms)}else C=v.uniforms;return C}function T(v,x){let C=h.get(x);return C!==void 0?++C.usedTimes:(C=new eA(n,x,v,s),c.push(C),h.set(x,C)),C}function y(v){if(--v.usedTimes===0){const x=c.indexOf(v);c[x]=c[c.length-1],c.pop(),h.delete(v.cacheKey),v.destroy()}}function A(v){a.remove(v)}function S(){a.dispose()}return{getParameters:p,getProgramCacheKey:_,getUniforms:M,acquireProgram:T,releaseProgram:y,releaseShaderCache:A,programs:c,dispose:S}}function oA(){let n=new WeakMap;function e(o){return n.has(o)}function t(o){let a=n.get(o);return a===void 0&&(a={},n.set(o,a)),a}function i(o){n.delete(o)}function s(o,a,l){n.get(o)[a]=l}function r(){n=new WeakMap}return{has:e,get:t,remove:i,update:s,dispose:r}}function aA(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.materialVariant!==e.materialVariant?n.materialVariant-e.materialVariant:n.z!==e.z?n.z-e.z:n.id-e.id}function Ff(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function Uf(){const n=[];let e=0;const t=[],i=[],s=[];function r(){e=0,t.length=0,i.length=0,s.length=0}function o(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function a(d,f,p,_,m,g){let M=n[e];return M===void 0?(M={id:d.id,object:d,geometry:f,material:p,materialVariant:o(d),groupOrder:_,renderOrder:d.renderOrder,z:m,group:g},n[e]=M):(M.id=d.id,M.object=d,M.geometry=f,M.material=p,M.materialVariant=o(d),M.groupOrder=_,M.renderOrder=d.renderOrder,M.z=m,M.group=g),e++,M}function l(d,f,p,_,m,g,M){M.reversedDepth===!0&&(m=-m);const T=a(d,f,p,_,m,g);p.transmission>0?i.push(T):p.transparent===!0?s.push(T):t.push(T)}function c(d,f,p,_,m,g){const M=a(d,f,p,_,m,g);p.transmission>0?i.unshift(M):p.transparent===!0?s.unshift(M):t.unshift(M)}function h(d,f){t.length>1&&t.sort(d||aA),i.length>1&&i.sort(f||Ff),s.length>1&&s.sort(f||Ff)}function u(){for(let d=e,f=n.length;d<f;d++){const p=n[d];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:t,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function lA(){let n=new WeakMap;function e(i,s){const r=n.get(i);let o;return r===void 0?(o=new Uf,n.set(i,[o])):s>=r.length?(o=new Uf,r.push(o)):o=r[s],o}function t(){n=new WeakMap}return{get:e,dispose:t}}function cA(){const n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new z,color:new Qe};break;case"SpotLight":t={position:new z,direction:new z,color:new Qe,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new z,color:new Qe,distance:0,decay:0};break;case"HemisphereLight":t={direction:new z,skyColor:new Qe,groundColor:new Qe};break;case"RectAreaLight":t={color:new Qe,position:new z,halfWidth:new z,halfHeight:new z};break}return n[e.id]=t,t}}}function hA(){const n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Be};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Be};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Be,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[e.id]=t,t}}}let uA=0;function dA(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function fA(n){const e=new cA,t=hA(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new z);const s=new z,r=new We,o=new We;function a(c){let h=0,u=0,d=0;for(let I=0;I<9;I++)i.probe[I].set(0,0,0);let f=0,p=0,_=0,m=0,g=0,M=0,T=0,y=0,A=0,S=0,v=0,x=0,C=0,R=0;c.sort(dA);for(let I=0,D=c.length;I<D;I++){const E=c[I],N=E.color,O=E.intensity,U=E.distance;let X=null;if(E.shadow&&E.shadow.map&&(E.shadow.map.texture.format===Ts?X=E.shadow.map.texture:X=E.shadow.map.depthTexture||E.shadow.map.texture),E.isAmbientLight)h+=N.r*O,u+=N.g*O,d+=N.b*O;else if(E.isLightProbe){for(let G=0;G<9;G++)i.probe[G].addScaledVector(E.sh.coefficients[G],O);R++}else if(E.isSunLight){const G=e.get(E);if(G.color.copy(E.color).multiplyScalar(E.intensity),E.castShadow){const W=E.shadow,J=t.get(E);J.shadowIntensity=W.intensity,J.shadowBias=W.bias,J.shadowNormalBias=W.normalBias,J.shadowRadius=W.radius,J.shadowMapSize.copy(W.mapSize).multiply(W.getFrameExtents()),i.sunShadow[p]=J,i.sunShadowMap[p]=X;const he=W.getViewportCount();for(let Ae=0;Ae<he;Ae++)i.sunShadowMatrix[_+Ae]=W.getMatrix(Ae),i.sunShadowCascade[_+Ae]=W._cascadeData[Ae];_+=he,p++}i.sun[f]=G,f++}else if(E.isDirectionalLight){const G=e.get(E);if(G.color.copy(E.color).multiplyScalar(E.intensity),E.castShadow){const W=E.shadow,J=t.get(E);J.shadowIntensity=W.intensity,J.shadowBias=W.bias,J.shadowNormalBias=W.normalBias,J.shadowRadius=W.radius,J.shadowMapSize=W.mapSize,i.directionalShadow[m]=J,i.directionalShadowMap[m]=X,i.directionalShadowMatrix[m]=E.shadow.matrix,A++}i.directional[m]=G,m++}else if(E.isSpotLight){const G=e.get(E);G.position.setFromMatrixPosition(E.matrixWorld),G.color.copy(N).multiplyScalar(O),G.distance=U,G.coneCos=Math.cos(E.angle),G.penumbraCos=Math.cos(E.angle*(1-E.penumbra)),G.decay=E.decay,i.spot[M]=G;const W=E.shadow;if(E.map&&(i.spotLightMap[x]=E.map,x++,W.updateMatrices(E),E.castShadow&&C++),i.spotLightMatrix[M]=W.matrix,E.castShadow){const J=t.get(E);J.shadowIntensity=W.intensity,J.shadowBias=W.bias,J.shadowNormalBias=W.normalBias,J.shadowRadius=W.radius,J.shadowMapSize=W.mapSize,i.spotShadow[M]=J,i.spotShadowMap[M]=X,v++}M++}else if(E.isRectAreaLight){const G=e.get(E);G.color.copy(N).multiplyScalar(O),G.halfWidth.set(E.width*.5,0,0),G.halfHeight.set(0,E.height*.5,0),i.rectArea[T]=G,T++}else if(E.isPointLight){const G=e.get(E);if(G.color.copy(E.color).multiplyScalar(E.intensity),G.distance=E.distance,G.decay=E.decay,E.castShadow){const W=E.shadow,J=t.get(E);J.shadowIntensity=W.intensity,J.shadowBias=W.bias,J.shadowNormalBias=W.normalBias,J.shadowRadius=W.radius,J.shadowMapSize=W.mapSize,J.shadowCameraNear=W.camera.near,J.shadowCameraFar=W.camera.far,i.pointShadow[g]=J,i.pointShadowMap[g]=X,i.pointShadowMatrix[g]=E.shadow.matrix,S++}i.point[g]=G,g++}else if(E.isHemisphereLight){const G=e.get(E);G.skyColor.copy(E.color).multiplyScalar(O),G.groundColor.copy(E.groundColor).multiplyScalar(O),i.hemi[y]=G,y++}}T>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=ve.LTC_FLOAT_1,i.rectAreaLTC2=ve.LTC_FLOAT_2):(i.rectAreaLTC1=ve.LTC_HALF_1,i.rectAreaLTC2=ve.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=d;const L=i.hash;(L.sunLength!==f||L.directionalLength!==m||L.pointLength!==g||L.spotLength!==M||L.rectAreaLength!==T||L.hemiLength!==y||L.numSunShadows!==p||L.numDirectionalShadows!==A||L.numPointShadows!==S||L.numSpotShadows!==v||L.numSpotMaps!==x||L.numLightProbes!==R)&&(i.sun.length=f,i.directional.length=m,i.spot.length=M,i.rectArea.length=T,i.point.length=g,i.hemi.length=y,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=_,i.sunShadowCascade.length=_,i.directionalShadow.length=A,i.directionalShadowMap.length=A,i.directionalShadowMatrix.length=A,i.pointShadow.length=S,i.pointShadowMap.length=S,i.pointShadowMatrix.length=S,i.spotShadow.length=v,i.spotShadowMap.length=v,i.spotLightMatrix.length=v+x-C,i.spotLightMap.length=x,i.numSpotLightShadowsWithMaps=C,i.numLightProbes=R,L.sunLength=f,L.directionalLength=m,L.pointLength=g,L.spotLength=M,L.rectAreaLength=T,L.hemiLength=y,L.numSunShadows=p,L.numDirectionalShadows=A,L.numPointShadows=S,L.numSpotShadows=v,L.numSpotMaps=x,L.numLightProbes=R,i.version=uA++)}function l(c,h){let u=0,d=0,f=0,p=0,_=0,m=0;const g=h.matrixWorldInverse;for(let M=0,T=c.length;M<T;M++){const y=c[M];if(y.isSunLight){const A=i.sun[u];A.direction.setFromMatrixPosition(y.matrixWorld),A.direction.transformDirection(g),u++}else if(y.isDirectionalLight){const A=i.directional[d];A.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),A.direction.sub(s),A.direction.transformDirection(g),d++}else if(y.isSpotLight){const A=i.spot[p];A.position.setFromMatrixPosition(y.matrixWorld),A.position.applyMatrix4(g),A.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),A.direction.sub(s),A.direction.transformDirection(g),p++}else if(y.isRectAreaLight){const A=i.rectArea[_];A.position.setFromMatrixPosition(y.matrixWorld),A.position.applyMatrix4(g),o.identity(),r.copy(y.matrixWorld),r.premultiply(g),o.extractRotation(r),A.halfWidth.set(y.width*.5,0,0),A.halfHeight.set(0,y.height*.5,0),A.halfWidth.applyMatrix4(o),A.halfHeight.applyMatrix4(o),_++}else if(y.isPointLight){const A=i.point[f];A.position.setFromMatrixPosition(y.matrixWorld),A.position.applyMatrix4(g),f++}else if(y.isHemisphereLight){const A=i.hemi[m];A.direction.setFromMatrixPosition(y.matrixWorld),A.direction.transformDirection(g),m++}}}return{setup:a,setupView:l,state:i}}function Of(n){const e=new fA(n),t=[],i=[],s=[];function r(u){h.camera=u,t.length=0,i.length=0,s.length=0}function o(u){u.isLightProbeGrid?s.push(u):t.push(u)}function a(u){i.push(u)}function l(){e.setup(t),s.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){e.setupView(t,u)}const h={lightsArray:t,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:o,pushShadow:a}}function pA(n){let e=new WeakMap;function t(s,r=0){const o=e.get(s);let a;return o===void 0?(a=new Of(n),e.set(s,[a])):r>=o.length?(a=new Of(n),o.push(a)):a=o[r],a}function i(){e=new WeakMap}return{get:t,dispose:i}}const mA=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,gA=`uniform sampler2D shadow_pass;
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
}`,vA=[new z(1,0,0),new z(-1,0,0),new z(0,1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1)],xA=[new z(0,-1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1),new z(0,-1,0),new z(0,-1,0)],kf=new We,Tr=new z,rc=new z;function _A(n,e,t){let i=new Oa;const s=new Be,r=new Be,o=new pt,a=new US,l=new OS,c={},h=t.maxTextureSize,u={[As]:Ft,[Ft]:As,[ii]:ii},d=new Xt({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Be},radius:{value:4}},vertexShader:mA,fragmentShader:gA}),f=d.clone();f.defines.HORIZONTAL_PASS=1;const p=new Wt;p.setAttribute("position",new Ri(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const _=new Ut(p,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ua;let g=this.type;this.render=function(S,v,x){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||S.length===0)return;this.type===cy&&(Ne("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ua);const C=n.getRenderTarget(),R=n.getActiveCubeFace(),L=n.getActiveMipmapLevel(),I=n.state;I.setBlending(nr),I.buffers.depth.getReversed()===!0?I.buffers.color.setClear(0,0,0,0):I.buffers.color.setClear(1,1,1,1),I.buffers.depth.setTest(!0),I.setScissorTest(!1);const D=g!==this.type;D&&v.traverse(function(E){E.material&&(Array.isArray(E.material)?E.material.forEach(N=>N.needsUpdate=!0):E.material.needsUpdate=!0)});for(let E=0,N=S.length;E<N;E++){const O=S[E],U=O.shadow;if(U===void 0){Ne("WebGLShadowMap:",O,"has no shadow.");continue}if(U.autoUpdate===!1&&U.needsUpdate===!1)continue;s.copy(U.mapSize);const X=U.getFrameExtents();s.multiply(X),r.copy(U.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/X.x),s.x=r.x*X.x,U.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/X.y),s.y=r.y*X.y,U.mapSize.y=r.y));const G=n.state.buffers.depth.getReversed();if(U.camera._reversedDepth=G,U.map===null||D===!0){if(U.map!==null&&(U.map.depthTexture!==null&&(U.map.depthTexture.dispose(),U.map.depthTexture=null),U.map.dispose()),this.type===Ir){if(O.isPointLight){Ne("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}U.map=new Wn(s.x,s.y,{format:Ts,type:li,minFilter:an,magFilter:an,generateMipmaps:!1}),U.map.texture.name=O.name+".shadowMap",U.map.depthTexture=new hr(s.x,s.y,Rn),U.map.depthTexture.name=O.name+".shadowMapDepth",U.map.depthTexture.format=Ki,U.map.depthTexture.compareFunction=null,U.map.depthTexture.minFilter=_t,U.map.depthTexture.magFilter=_t}else O.isPointLight?(U.map=new du(s.x),U.map.depthTexture=new s0(s.x,ai)):(U.map=new Wn(s.x,s.y),U.map.depthTexture=new hr(s.x,s.y,ai)),U.map.depthTexture.name=O.name+".shadowMap",U.map.depthTexture.format=Ki,this.type===ua?(U.map.depthTexture.compareFunction=G?Wm:$m,U.map.depthTexture.minFilter=an,U.map.depthTexture.magFilter=an):(U.map.depthTexture.compareFunction=null,U.map.depthTexture.minFilter=_t,U.map.depthTexture.magFilter=_t);U.camera.updateProjectionMatrix()}U.map.isWebGLCubeRenderTarget!==!0&&(U.map.width!==s.x||U.map.height!==s.y)&&U.map.setSize(s.x,s.y);const W=U.map.isWebGLCubeRenderTarget?6:U.getViewportCount();O.isPointLight!==!0&&U.updateMatrices(O,x);const J=(U.camera.layers.mask&4294967294)!==0?U.camera.layers:x.layers;for(let he=0;he<W;he++){const Ae=U.getCamera(he);if(O.isPointLight){const Y=U.camera,re=U.matrix,ye=O.distance||Y.far;ye!==Y.far&&(Y.far=ye,Y.updateProjectionMatrix()),Tr.setFromMatrixPosition(O.matrixWorld),Y.position.copy(Tr),rc.copy(Y.position),rc.add(vA[he]),Y.up.copy(xA[he]),Y.lookAt(rc),Y.updateMatrixWorld(),re.makeTranslation(-Tr.x,-Tr.y,-Tr.z),kf.multiplyMatrices(Y.projectionMatrix,Y.matrixWorldInverse),U._frustum.setFromProjectionMatrix(kf,Y.coordinateSystem,Y.reversedDepth)}if(U.map.isWebGLCubeRenderTarget)n.setRenderTarget(U.map,he),n.clear();else{he===0&&(n.setRenderTarget(U.map),n.clear());const Y=U.getViewport(he);o.set(r.x*Y.x,r.y*Y.y,r.x*Y.z,r.y*Y.w),I.viewport(o)}i=U.getFrustum(he),y(v,x,Ae,O,J,this.type)}U.isPointLightShadow!==!0&&this.type===Ir&&M(U,x),U.needsUpdate=!1}g=this.type,m.needsUpdate=!1,n.setRenderTarget(C,R,L)};function M(S,v){const x=e.update(_);d.defines.VSM_SAMPLES!==S.blurSamples&&(d.defines.VSM_SAMPLES=S.blurSamples,f.defines.VSM_SAMPLES=S.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),S.mapPass===null?S.mapPass=new Wn(s.x,s.y,{format:Ts,type:li}):(S.mapPass.width!==S.map.width||S.mapPass.height!==S.map.height)&&S.mapPass.setSize(S.map.width,S.map.height),d.uniforms.shadow_pass.value=S.map.depthTexture,d.uniforms.resolution.value.set(S.map.width,S.map.height),d.uniforms.radius.value=S.radius,n.setRenderTarget(S.mapPass),n.clear(),n.renderBufferDirect(v,null,x,d,_,null),f.uniforms.shadow_pass.value=S.mapPass.texture,f.uniforms.resolution.value.set(S.map.width,S.map.height),f.uniforms.radius.value=S.radius,n.setRenderTarget(S.map),n.clear(),n.renderBufferDirect(v,null,x,f,_,null)}function T(S,v,x,C){let R=null;const L=x.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(L!==void 0)R=L;else if(R=x.isPointLight===!0?l:a,n.localClippingEnabled&&v.clipShadows===!0&&Array.isArray(v.clippingPlanes)&&v.clippingPlanes.length!==0||v.displacementMap&&v.displacementScale!==0||v.alphaMap&&v.alphaTest>0||v.map&&v.alphaTest>0||v.alphaToCoverage===!0){const I=R.uuid,D=v.uuid;let E=c[I];E===void 0&&(E={},c[I]=E);let N=E[D];N===void 0&&(N=R.clone(),E[D]=N,v.addEventListener("dispose",A)),R=N}if(R.visible=v.visible,R.wireframe=v.wireframe,C===Ir?R.side=v.shadowSide!==null?v.shadowSide:v.side:R.side=v.shadowSide!==null?v.shadowSide:u[v.side],R.alphaMap=v.alphaMap,R.alphaTest=v.alphaToCoverage===!0?.5:v.alphaTest,R.map=v.map,R.clipShadows=v.clipShadows,R.clippingPlanes=v.clippingPlanes,R.clipIntersection=v.clipIntersection,R.displacementMap=v.displacementMap,R.displacementScale=v.displacementScale,R.displacementBias=v.displacementBias,R.wireframeLinewidth=v.wireframeLinewidth,R.linewidth=v.linewidth,x.isPointLight===!0&&R.isMeshDistanceMaterial===!0){const I=n.properties.get(R);I.light=x}return R}function y(S,v,x,C,R,L){if(S.visible===!1)return;if(S.layers.test(R)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&L===Ir)&&(!S.frustumCulled||S.intersectsFrustum(i))){S.modelViewMatrix.multiplyMatrices(x.matrixWorldInverse,S.matrixWorld);const E=e.update(S),N=S.material;if(Array.isArray(N)){const O=E.groups;for(let U=0,X=O.length;U<X;U++){const G=O[U],W=N[G.materialIndex];if(W&&W.visible){const J=T(S,W,C,L);S.onBeforeShadow(n,S,v,x,E,J,G),n.renderBufferDirect(x,null,E,J,S,G),S.onAfterShadow(n,S,v,x,E,J,G)}}}else if(N.visible){const O=T(S,N,C,L);S.onBeforeShadow(n,S,v,x,E,O,null),n.renderBufferDirect(x,null,E,O,S,null),S.onAfterShadow(n,S,v,x,E,O,null)}}const D=S.children;for(let E=0,N=D.length;E<N;E++)y(D[E],v,x,C,R,L)}function A(S){S.target.removeEventListener("dispose",A);for(const x in c){const C=c[x],R=S.target.uuid;R in C&&(C[R].dispose(),delete C[R])}}}function MA(n,e){function t(){let F=!1;const ee=new pt;let Z=null;const ce=new pt(0,0,0,0);return{setMask:function(se){Z!==se&&!F&&(n.colorMask(se,se,se,se),Z=se)},setLocked:function(se){F=se},setClear:function(se,ae,Pe,Ve,ie){ie===!0&&(se*=Ve,ae*=Ve,Pe*=Ve),ee.set(se,ae,Pe,Ve),ce.equals(ee)===!1&&(n.clearColor(se,ae,Pe,Ve),ce.copy(ee))},reset:function(){F=!1,Z=null,ce.set(-1,0,0,0)}}}function i(){let F=!1,ee=!1,Z=null,ce=null,se=null;return{setReversed:function(ae){if(ee!==ae){const Pe=e.get("EXT_clip_control");ae?Pe.clipControlEXT(Pe.LOWER_LEFT_EXT,Pe.ZERO_TO_ONE_EXT):Pe.clipControlEXT(Pe.LOWER_LEFT_EXT,Pe.NEGATIVE_ONE_TO_ONE_EXT),ee=ae;const Ve=se;se=null,this.setClear(Ve)}},getReversed:function(){return ee},setTest:function(ae){ae?pe(n.DEPTH_TEST):De(n.DEPTH_TEST)},setMask:function(ae){Z!==ae&&!F&&(n.depthMask(ae),Z=ae)},setFunc:function(ae){if(ee&&(ae=$y[ae]),ce!==ae){switch(ae){case Nc:n.depthFunc(n.NEVER);break;case Fc:n.depthFunc(n.ALWAYS);break;case Uc:n.depthFunc(n.LESS);break;case jr:n.depthFunc(n.LEQUAL);break;case Oc:n.depthFunc(n.EQUAL);break;case kc:n.depthFunc(n.GEQUAL);break;case Bc:n.depthFunc(n.GREATER);break;case zc:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}ce=ae}},setLocked:function(ae){F=ae},setClear:function(ae){se!==ae&&(se=ae,ee&&(ae=1-ae),n.clearDepth(ae))},reset:function(){F=!1,Z=null,ce=null,se=null,ee=!1}}}function s(){let F=!1,ee=null,Z=null,ce=null,se=null,ae=null,Pe=null,Ve=null,ie=null;return{setTest:function(Le){F||(Le?pe(n.STENCIL_TEST):De(n.STENCIL_TEST))},setMask:function(Le){ee!==Le&&!F&&(n.stencilMask(Le),ee=Le)},setFunc:function(Le,ze,ge){(Z!==Le||ce!==ze||se!==ge)&&(n.stencilFunc(Le,ze,ge),Z=Le,ce=ze,se=ge)},setOp:function(Le,ze,ge){(ae!==Le||Pe!==ze||Ve!==ge)&&(n.stencilOp(Le,ze,ge),ae=Le,Pe=ze,Ve=ge)},setLocked:function(Le){F=Le},setClear:function(Le){ie!==Le&&(n.clearStencil(Le),ie=Le)},reset:function(){F=!1,ee=null,Z=null,ce=null,se=null,ae=null,Pe=null,Ve=null,ie=null}}}const r=new t,o=new i,a=new s;let l={};const c=new WeakMap;let h={},u={},d={},f=new WeakMap,p=[],_=null,m=!1,g=null,M=null,T=null,y=null,A=null,S=null,v=null,x=new Qe(0,0,0),C=0,R=!1,L=null,I=null,D=null,E=null,N=null;const O=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let U=!1,X=0;const G=n.getParameter(n.VERSION);G.indexOf("WebGL")!==-1?(X=parseFloat(/^WebGL (\d)/.exec(G)[1]),U=X>=1):G.indexOf("OpenGL ES")!==-1&&(X=parseFloat(/^OpenGL ES (\d)/.exec(G)[1]),U=X>=2);let W=null,J={};const he=n.getParameter(n.SCISSOR_BOX),Ae=n.getParameter(n.VIEWPORT),Y=new pt().fromArray(he),re=new pt().fromArray(Ae);function ye(F,ee,Z,ce){const se=new Uint8Array(4),ae=n.createTexture();n.bindTexture(F,ae),n.texParameteri(F,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(F,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let Pe=0;Pe<Z;Pe++)F===n.TEXTURE_3D||F===n.TEXTURE_2D_ARRAY?n.texImage3D(ee,0,n.RGBA,1,1,ce,0,n.RGBA,n.UNSIGNED_BYTE,se):n.texImage2D(ee+Pe,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,se);return ae}const Re={};Re[n.TEXTURE_2D]=ye(n.TEXTURE_2D,n.TEXTURE_2D,1),Re[n.TEXTURE_CUBE_MAP]=ye(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),Re[n.TEXTURE_2D_ARRAY]=ye(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),Re[n.TEXTURE_3D]=ye(n.TEXTURE_3D,n.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),pe(n.DEPTH_TEST),o.setFunc(jr),Pt(!1),at(Bd),pe(n.CULL_FACE),Xe(nr);function pe(F){h[F]!==!0&&(n.enable(F),h[F]=!0)}function De(F){h[F]!==!1&&(n.disable(F),h[F]=!1)}function dt(F,ee){return d[F]!==ee?(n.bindFramebuffer(F,ee),d[F]=ee,F===n.DRAW_FRAMEBUFFER&&(d[n.FRAMEBUFFER]=ee),F===n.FRAMEBUFFER&&(d[n.DRAW_FRAMEBUFFER]=ee),!0):!1}function Ce(F,ee){let Z=p,ce=!1;if(F){Z=f.get(ee),Z===void 0&&(Z=[],f.set(ee,Z));const se=F.textures;if(Z.length!==se.length||Z[0]!==n.COLOR_ATTACHMENT0){for(let ae=0,Pe=se.length;ae<Pe;ae++)Z[ae]=n.COLOR_ATTACHMENT0+ae;Z.length=se.length,ce=!0}}else Z[0]!==n.BACK&&(Z[0]=n.BACK,ce=!0);ce&&n.drawBuffers(Z)}function K(F){return _!==F?(n.useProgram(F),_=F,!0):!1}const Me={[Zs]:n.FUNC_ADD,[uy]:n.FUNC_SUBTRACT,[dy]:n.FUNC_REVERSE_SUBTRACT};Me[fy]=n.MIN,Me[py]=n.MAX;const be={[my]:n.ZERO,[gy]:n.ONE,[vy]:n.SRC_COLOR,[Tm]:n.SRC_ALPHA,[by]:n.SRC_ALPHA_SATURATE,[yy]:n.DST_COLOR,[_y]:n.DST_ALPHA,[xy]:n.ONE_MINUS_SRC_COLOR,[Rm]:n.ONE_MINUS_SRC_ALPHA,[Sy]:n.ONE_MINUS_DST_COLOR,[My]:n.ONE_MINUS_DST_ALPHA,[wy]:n.CONSTANT_COLOR,[Ey]:n.ONE_MINUS_CONSTANT_COLOR,[Ay]:n.CONSTANT_ALPHA,[Ty]:n.ONE_MINUS_CONSTANT_ALPHA};function Xe(F,ee,Z,ce,se,ae,Pe,Ve,ie,Le){if(F===nr){m===!0&&(De(n.BLEND),m=!1);return}if(m===!1&&(pe(n.BLEND),m=!0),F!==hy){if(F!==g||Le!==R){if((M!==Zs||A!==Zs)&&(n.blendEquation(n.FUNC_ADD),M=Zs,A=Zs),Le)switch(F){case $r:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case zd:n.blendFunc(n.ONE,n.ONE);break;case Gd:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case Hd:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:tt("WebGLState: Invalid blending: ",F);break}else switch(F){case $r:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case zd:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case Gd:tt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Hd:tt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:tt("WebGLState: Invalid blending: ",F);break}T=null,y=null,S=null,v=null,x.set(0,0,0),C=0,g=F,R=Le}return}se=se||ee,ae=ae||Z,Pe=Pe||ce,(ee!==M||se!==A)&&(n.blendEquationSeparate(Me[ee],Me[se]),M=ee,A=se),(Z!==T||ce!==y||ae!==S||Pe!==v)&&(n.blendFuncSeparate(be[Z],be[ce],be[ae],be[Pe]),T=Z,y=ce,S=ae,v=Pe),(Ve.equals(x)===!1||ie!==C)&&(n.blendColor(Ve.r,Ve.g,Ve.b,ie),x.copy(Ve),C=ie),g=F,R=!1}function it(F,ee){F.side===ii?De(n.CULL_FACE):pe(n.CULL_FACE);let Z=F.side===Ft;ee&&(Z=!Z),Pt(Z),F.blending===$r&&F.transparent===!1?Xe(nr):Xe(F.blending,F.blendEquation,F.blendSrc,F.blendDst,F.blendEquationAlpha,F.blendSrcAlpha,F.blendDstAlpha,F.blendColor,F.blendAlpha,F.premultipliedAlpha),o.setFunc(F.depthFunc),o.setTest(F.depthTest),o.setMask(F.depthWrite),r.setMask(F.colorWrite);const ce=F.stencilWrite;a.setTest(ce),ce&&(a.setMask(F.stencilWriteMask),a.setFunc(F.stencilFunc,F.stencilRef,F.stencilFuncMask),a.setOp(F.stencilFail,F.stencilZFail,F.stencilZPass)),Bt(F.polygonOffset,F.polygonOffsetFactor,F.polygonOffsetUnits),F.alphaToCoverage===!0?pe(n.SAMPLE_ALPHA_TO_COVERAGE):De(n.SAMPLE_ALPHA_TO_COVERAGE)}function Pt(F){L!==F&&(F?n.frontFace(n.CW):n.frontFace(n.CCW),L=F)}function at(F){F!==ay?(pe(n.CULL_FACE),F!==I&&(F===Bd?n.cullFace(n.BACK):F===ly?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):De(n.CULL_FACE),I=F}function qn(F){F!==D&&(U&&n.lineWidth(F),D=F)}function Bt(F,ee,Z){F?(pe(n.POLYGON_OFFSET_FILL),(E!==ee||N!==Z)&&(E=ee,N=Z,o.getReversed()&&(ee=-ee,Z=-Z),n.polygonOffset(ee,Z))):De(n.POLYGON_OFFSET_FILL)}function xn(F){F?pe(n.SCISSOR_TEST):De(n.SCISSOR_TEST)}function _n(F){F===void 0&&(F=n.TEXTURE0+O-1),W!==F&&(n.activeTexture(F),W=F)}function Mn(F,ee,Z){Z===void 0&&(W===null?Z=n.TEXTURE0+O-1:Z=W);let ce=J[Z];ce===void 0&&(ce={type:void 0,texture:void 0},J[Z]=ce),(ce.type!==F||ce.texture!==ee)&&(W!==Z&&(n.activeTexture(Z),W=Z),n.bindTexture(F,ee||Re[F]),ce.type=F,ce.texture=ee)}function B(){const F=J[W];F!==void 0&&F.type!==void 0&&(n.bindTexture(F.type,null),F.type=void 0,F.texture=void 0)}function yn(){try{n.compressedTexImage2D(...arguments)}catch(F){tt("WebGLState:",F)}}function mt(){try{n.compressedTexImage3D(...arguments)}catch(F){tt("WebGLState:",F)}}function gt(){try{n.texSubImage2D(...arguments)}catch(F){tt("WebGLState:",F)}}function me(){try{n.texSubImage3D(...arguments)}catch(F){tt("WebGLState:",F)}}function Lt(){try{n.compressedTexSubImage2D(...arguments)}catch(F){tt("WebGLState:",F)}}function Ie(){try{n.compressedTexSubImage3D(...arguments)}catch(F){tt("WebGLState:",F)}}function Fe(){try{n.texStorage2D(...arguments)}catch(F){tt("WebGLState:",F)}}function P(){try{n.texStorage3D(...arguments)}catch(F){tt("WebGLState:",F)}}function b(){try{n.texImage2D(...arguments)}catch(F){tt("WebGLState:",F)}}function V(){try{n.texImage3D(...arguments)}catch(F){tt("WebGLState:",F)}}function ne(F){return u[F]!==void 0?u[F]:n.getParameter(F)}function te(F,ee){u[F]!==ee&&(n.pixelStorei(F,ee),u[F]=ee)}function oe(F){Y.equals(F)===!1&&(n.scissor(F.x,F.y,F.z,F.w),Y.copy(F))}function de(F){re.equals(F)===!1&&(n.viewport(F.x,F.y,F.z,F.w),re.copy(F))}function j(F,ee){let Z=c.get(ee);Z===void 0&&(Z=new WeakMap,c.set(ee,Z));let ce=Z.get(F);ce===void 0&&(ce=n.getUniformBlockIndex(ee,F.name),n.uniformBlockBinding(ee,ce,ce),Z.set(F,ce))}function Q(F,ee,Z){const se=c.get(ee).get(F);l[se]!==Z&&(n.bindBufferBase(n.UNIFORM_BUFFER,se,Z),l[se]=Z)}function le(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),o.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),n.pixelStorei(n.PACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.BROWSER_DEFAULT_WEBGL),n.pixelStorei(n.PACK_ROW_LENGTH,0),n.pixelStorei(n.PACK_SKIP_PIXELS,0),n.pixelStorei(n.PACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_ROW_LENGTH,0),n.pixelStorei(n.UNPACK_IMAGE_HEIGHT,0),n.pixelStorei(n.UNPACK_SKIP_PIXELS,0),n.pixelStorei(n.UNPACK_SKIP_ROWS,0),n.pixelStorei(n.UNPACK_SKIP_IMAGES,0),h={},u={},W=null,J={},d={},l={},f=new WeakMap,p=[],_=null,m=!1,g=null,M=null,T=null,y=null,A=null,S=null,v=null,x=new Qe(0,0,0),C=0,R=!1,L=null,I=null,D=null,E=null,N=null,Y.set(0,0,n.canvas.width,n.canvas.height),re.set(0,0,n.canvas.width,n.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:pe,disable:De,bindFramebuffer:dt,drawBuffers:Ce,useProgram:K,setBlending:Xe,setMaterial:it,setFlipSided:Pt,setCullFace:at,setLineWidth:qn,setPolygonOffset:Bt,setScissorTest:xn,activeTexture:_n,bindTexture:Mn,unbindTexture:B,compressedTexImage2D:yn,compressedTexImage3D:mt,texImage2D:b,texImage3D:V,pixelStorei:te,getParameter:ne,updateUBOMapping:j,uniformBlockBinding:Q,texStorage2D:Fe,texStorage3D:P,texSubImage2D:gt,texSubImage3D:me,compressedTexSubImage2D:Lt,compressedTexSubImage3D:Ie,scissor:oe,viewport:de,reset:le}}function yA(n,e,t,i,s,r,o){const a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Be,h=new WeakMap,u=new Set;let d;const f=new WeakMap,p=new Set,_=new FinalizationRegistry(P=>p.delete(P));let m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(P,b){return m?new OffscreenCanvas(P,b):Ua("canvas")}function M(P,b,V){let ne=1;const te=Fe(P);if((te.width>V||te.height>V)&&(ne=V/Math.max(te.width,te.height)),ne<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){const oe=Math.floor(ne*te.width),de=Math.floor(ne*te.height);d===void 0&&(d=g(oe,de));const j=b?g(oe,de):d;return j.width=oe,j.height=de,j.getContext("2d").drawImage(P,0,0,oe,de),Ne("WebGLRenderer: Texture has been resized from ("+te.width+"x"+te.height+") to ("+oe+"x"+de+")."),j}else return"data"in P&&Ne("WebGLRenderer: Image in DataTexture is too big ("+te.width+"x"+te.height+")."),P;return P}function T(P){return P.generateMipmaps}function y(P){n.generateMipmap(P)}function A(P){return P.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?n.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function S(P,b,V,ne,te,oe=!1){if(P!==null){if(n[P]!==void 0)return n[P];Ne("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let de;ne&&(de=e.get("EXT_texture_norm16"),de||Ne("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let j=b;if(b===n.RED&&(V===n.FLOAT&&(j=n.R32F),V===n.HALF_FLOAT&&(j=n.R16F),V===n.UNSIGNED_BYTE&&(j=n.R8),V===n.UNSIGNED_SHORT&&de&&(j=de.R16_EXT),V===n.SHORT&&de&&(j=de.R16_SNORM_EXT)),b===n.RED_INTEGER&&(V===n.UNSIGNED_BYTE&&(j=n.R8UI),V===n.UNSIGNED_SHORT&&(j=n.R16UI),V===n.UNSIGNED_INT&&(j=n.R32UI),V===n.BYTE&&(j=n.R8I),V===n.SHORT&&(j=n.R16I),V===n.INT&&(j=n.R32I)),b===n.RG&&(V===n.FLOAT&&(j=n.RG32F),V===n.HALF_FLOAT&&(j=n.RG16F),V===n.UNSIGNED_BYTE&&(j=n.RG8),V===n.UNSIGNED_SHORT&&de&&(j=de.RG16_EXT),V===n.SHORT&&de&&(j=de.RG16_SNORM_EXT)),b===n.RG_INTEGER&&(V===n.UNSIGNED_BYTE&&(j=n.RG8UI),V===n.UNSIGNED_SHORT&&(j=n.RG16UI),V===n.UNSIGNED_INT&&(j=n.RG32UI),V===n.BYTE&&(j=n.RG8I),V===n.SHORT&&(j=n.RG16I),V===n.INT&&(j=n.RG32I)),b===n.RGB_INTEGER&&(V===n.UNSIGNED_BYTE&&(j=n.RGB8UI),V===n.UNSIGNED_SHORT&&(j=n.RGB16UI),V===n.UNSIGNED_INT&&(j=n.RGB32UI),V===n.BYTE&&(j=n.RGB8I),V===n.SHORT&&(j=n.RGB16I),V===n.INT&&(j=n.RGB32I)),b===n.RGBA_INTEGER&&(V===n.UNSIGNED_BYTE&&(j=n.RGBA8UI),V===n.UNSIGNED_SHORT&&(j=n.RGBA16UI),V===n.UNSIGNED_INT&&(j=n.RGBA32UI),V===n.BYTE&&(j=n.RGBA8I),V===n.SHORT&&(j=n.RGBA16I),V===n.INT&&(j=n.RGBA32I)),b===n.RGB&&(V===n.UNSIGNED_SHORT&&de&&(j=de.RGB16_EXT),V===n.SHORT&&de&&(j=de.RGB16_SNORM_EXT),V===n.UNSIGNED_INT_5_9_9_9_REV&&(j=n.RGB9_E5),V===n.UNSIGNED_INT_10F_11F_11F_REV&&(j=n.R11F_G11F_B10F)),b===n.RGBA){const Q=oe?Na:Ke.getTransfer(te);V===n.FLOAT&&(j=n.RGBA32F),V===n.HALF_FLOAT&&(j=n.RGBA16F),V===n.UNSIGNED_BYTE&&(j=Q===ot?n.SRGB8_ALPHA8:n.RGBA8),V===n.UNSIGNED_SHORT&&de&&(j=de.RGBA16_EXT),V===n.SHORT&&de&&(j=de.RGBA16_SNORM_EXT),V===n.UNSIGNED_SHORT_4_4_4_4&&(j=n.RGBA4),V===n.UNSIGNED_SHORT_5_5_5_1&&(j=n.RGB5_A1)}return(j===n.R16F||j===n.R32F||j===n.RG16F||j===n.RG32F||j===n.RGBA16F||j===n.RGBA32F)&&e.get("EXT_color_buffer_float"),j}function v(P,b){let V;return P?b===null||b===ai||b===cr?V=n.DEPTH24_STENCIL8:b===Rn?V=n.DEPTH32F_STENCIL8:b===eo&&(V=n.DEPTH24_STENCIL8,Ne("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):b===null||b===ai||b===cr?V=n.DEPTH_COMPONENT24:b===Rn?V=n.DEPTH_COMPONENT32F:b===eo&&(V=n.DEPTH_COMPONENT16),V}function x(P,b){return T(P)===!0||P.isFramebufferTexture&&P.minFilter!==_t&&P.minFilter!==an?Math.log2(Math.max(b.width,b.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?b.mipmaps.length:1}function C(P){const b=new WeakRef(P);i.get(P).__ref=b,p.add(b),_.register(P,b,b)}function R(P){const b=i.get(P).__ref;b!==void 0&&(p.delete(b),_.unregister(b))}function L(P){D(P.target)}function I(P){E(P.target)}function D(P){P.removeEventListener("dispose",L),R(P),O(P),P.isVideoTexture&&h.delete(P),P.isHTMLTexture&&u.delete(P)}function E(P){P.removeEventListener("dispose",I),R(P),X(P)}function N(){for(const P of p){const b=P.deref();b!==void 0&&(b.isRenderTarget===!0?E(b):D(b))}p.clear(),u.clear()}function O(P){const b=i.get(P);if(b.__webglInit===void 0)return;const V=P.source,ne=f.get(V);if(ne){const te=ne[b.__cacheKey];te.usedTimes--,te.usedTimes===0&&U(P),Object.keys(ne).length===0&&f.delete(V)}i.remove(P)}function U(P){const b=i.get(P);n.deleteTexture(b.__webglTexture);const V=P.source,ne=f.get(V);delete ne[b.__cacheKey],o.memory.textures--}function X(P){const b=i.get(P);b.__depthDisposeCallback&&b.__depthDisposeCallback();const V=P.depthTexture;if(V&&V.renderTarget===P&&D(V),P.isWebGLCubeRenderTarget)for(let te=0;te<6;te++){if(Array.isArray(b.__webglFramebuffer[te]))for(let oe=0;oe<b.__webglFramebuffer[te].length;oe++)n.deleteFramebuffer(b.__webglFramebuffer[te][oe]);else n.deleteFramebuffer(b.__webglFramebuffer[te]);b.__webglDepthbuffer&&n.deleteRenderbuffer(b.__webglDepthbuffer[te])}else{if(Array.isArray(b.__webglFramebuffer))for(let te=0;te<b.__webglFramebuffer.length;te++)n.deleteFramebuffer(b.__webglFramebuffer[te]);else n.deleteFramebuffer(b.__webglFramebuffer);if(b.__webglDepthbuffer&&n.deleteRenderbuffer(b.__webglDepthbuffer),b.__webglMultisampledFramebuffer&&n.deleteFramebuffer(b.__webglMultisampledFramebuffer),b.__webglColorRenderbuffer)for(let te=0;te<b.__webglColorRenderbuffer.length;te++)b.__webglColorRenderbuffer[te]&&n.deleteRenderbuffer(b.__webglColorRenderbuffer[te]);b.__webglDepthRenderbuffer&&n.deleteRenderbuffer(b.__webglDepthRenderbuffer)}const ne=P.textures;for(let te=0,oe=ne.length;te<oe;te++){const de=i.get(ne[te]);de.__webglTexture&&(n.deleteTexture(de.__webglTexture),o.memory.textures--),i.remove(ne[te])}i.remove(P)}let G=0;function W(){G=0}function J(){return G}function he(P){G=P}function Ae(){const P=G;return P>=s.maxTextures&&Ne("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+s.maxTextures),G+=1,P}function Y(P){const b=[];return b.push(P.wrapS),b.push(P.wrapT),b.push(P.wrapR||0),b.push(P.magFilter),b.push(P.minFilter),b.push(P.anisotropy),b.push(P.internalFormat),b.push(P.format),b.push(P.type),b.push(P.generateMipmaps),b.push(P.mipmapsAutoUpdate),b.push(P.premultiplyAlpha),b.push(P.flipY),b.push(P.unpackAlignment),b.push(P.colorSpace),b.join()}function re(P,b){const V=i.get(P);if(P.isVideoTexture&&Lt(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&V.__version!==P.version){const ne=P.image;if(ne===null)Ne("WebGLRenderer: Texture marked for update but no image data found.");else if(ne.complete===!1)Ne("WebGLRenderer: Texture marked for update but image is incomplete");else{it(V,P,b);return}}else P.isExternalTexture&&(V.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,V.__webglTexture,n.TEXTURE0+b)}function ye(P,b){const V=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&V.__version!==P.version){it(V,P,b);return}else P.isExternalTexture&&(V.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(n.TEXTURE_2D_ARRAY,V.__webglTexture,n.TEXTURE0+b)}function Re(P,b){const V=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&V.__version!==P.version){it(V,P,b);return}t.bindTexture(n.TEXTURE_3D,V.__webglTexture,n.TEXTURE0+b)}function pe(P,b){const V=i.get(P);if(P.version>0&&V.__version!==P.version){Pt(V,P,b);return}t.bindTexture(n.TEXTURE_CUBE_MAP,V.__webglTexture,n.TEXTURE0+b)}const De={[Gc]:n.REPEAT,[bi]:n.CLAMP_TO_EDGE,[Hc]:n.MIRRORED_REPEAT},dt={[_t]:n.NEAREST,[Py]:n.NEAREST_MIPMAP_NEAREST,[Lo]:n.NEAREST_MIPMAP_LINEAR,[an]:n.LINEAR,[Ul]:n.LINEAR_MIPMAP_NEAREST,[Wi]:n.LINEAR_MIPMAP_LINEAR},Ce={[Ny]:n.NEVER,[Xm]:n.ALWAYS,[Fy]:n.LESS,[$m]:n.LEQUAL,[Uy]:n.EQUAL,[Wm]:n.GEQUAL,[Oy]:n.GREATER,[ky]:n.NOTEQUAL};function K(P,b){if(b.type===Rn&&e.has("OES_texture_float_linear")===!1&&(b.magFilter===an||b.magFilter===Ul||b.magFilter===Lo||b.magFilter===Wi||b.minFilter===an||b.minFilter===Ul||b.minFilter===Lo||b.minFilter===Wi)&&Ne("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(P,n.TEXTURE_WRAP_S,De[b.wrapS]),n.texParameteri(P,n.TEXTURE_WRAP_T,De[b.wrapT]),(P===n.TEXTURE_3D||P===n.TEXTURE_2D_ARRAY)&&n.texParameteri(P,n.TEXTURE_WRAP_R,De[b.wrapR]),n.texParameteri(P,n.TEXTURE_MAG_FILTER,dt[b.magFilter]),n.texParameteri(P,n.TEXTURE_MIN_FILTER,dt[b.minFilter]),b.compareFunction&&(n.texParameteri(P,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(P,n.TEXTURE_COMPARE_FUNC,Ce[b.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(b.magFilter===_t||b.minFilter!==Lo&&b.minFilter!==Wi||b.type===Rn&&e.has("OES_texture_float_linear")===!1)return;if(b.anisotropy>1||i.get(b).__currentAnisotropy){const V=e.get("EXT_texture_filter_anisotropic");n.texParameterf(P,V.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(b.anisotropy,s.getMaxAnisotropy())),i.get(b).__currentAnisotropy=b.anisotropy}}}function Me(P,b){let V=!1;P.__webglInit===void 0&&(P.__webglInit=!0,b.addEventListener("dispose",L),C(b));const ne=b.source;let te=f.get(ne);te===void 0&&(te={},f.set(ne,te));const oe=Y(b);if(oe!==P.__cacheKey){te[oe]===void 0&&(te[oe]={texture:n.createTexture(),usedTimes:0},o.memory.textures++,V=!0),te[oe].usedTimes++;const de=te[P.__cacheKey];de!==void 0&&(te[P.__cacheKey].usedTimes--,de.usedTimes===0&&U(b)),P.__cacheKey=oe,P.__webglTexture=te[oe].texture}return V}function be(P,b,V){return Math.floor(Math.floor(P/V)/b)}function Xe(P,b,V,ne){const oe=P.updateRanges;if(oe.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,b.width,b.height,V,ne,b.data);else{oe.sort((F,ee)=>F.start-ee.start);let de=0;for(let F=1;F<oe.length;F++){const ee=oe[de],Z=oe[F],ce=ee.start+ee.count,se=be(Z.start,b.width,4),ae=be(ee.start,b.width,4);Z.start<=ce+1&&se===ae&&be(Z.start+Z.count-1,b.width,4)===se?ee.count=Math.max(ee.count,Z.start+Z.count-ee.start):(++de,oe[de]=Z)}oe.length=de+1;const j=t.getParameter(n.UNPACK_ROW_LENGTH),Q=t.getParameter(n.UNPACK_SKIP_PIXELS),le=t.getParameter(n.UNPACK_SKIP_ROWS);t.pixelStorei(n.UNPACK_ROW_LENGTH,b.width);for(let F=0,ee=oe.length;F<ee;F++){const Z=oe[F],ce=Math.floor(Z.start/4),se=Math.ceil(Z.count/4),ae=ce%b.width,Pe=Math.floor(ce/b.width),Ve=se,ie=1;t.pixelStorei(n.UNPACK_SKIP_PIXELS,ae),t.pixelStorei(n.UNPACK_SKIP_ROWS,Pe),t.texSubImage2D(n.TEXTURE_2D,0,ae,Pe,Ve,ie,V,ne,b.data)}P.clearUpdateRanges(),t.pixelStorei(n.UNPACK_ROW_LENGTH,j),t.pixelStorei(n.UNPACK_SKIP_PIXELS,Q),t.pixelStorei(n.UNPACK_SKIP_ROWS,le)}}function it(P,b,V){let ne=n.TEXTURE_2D;(b.isDataArrayTexture||b.isCompressedArrayTexture)&&(ne=n.TEXTURE_2D_ARRAY),b.isData3DTexture&&(ne=n.TEXTURE_3D);const te=Me(P,b),oe=b.source;t.bindTexture(ne,P.__webglTexture,n.TEXTURE0+V);const de=i.get(oe);if(oe.version!==de.__version||te===!0){if(t.activeTexture(n.TEXTURE0+V),(typeof ImageBitmap<"u"&&b.image instanceof ImageBitmap)===!1){const ie=Ke.getPrimaries(Ke.workingColorSpace),Le=b.colorSpace===Vi?null:Ke.getPrimaries(b.colorSpace),ze=b.colorSpace===Vi||ie===Le?n.NONE:n.BROWSER_DEFAULT_WEBGL;t.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,b.flipY),t.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,b.premultiplyAlpha),t.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,ze)}t.pixelStorei(n.UNPACK_ALIGNMENT,b.unpackAlignment);let Q=M(b.image,!1,s.maxTextureSize);Q=Ie(b,Q);const le=r.convert(b.format,b.colorSpace),F=r.convert(b.type);let ee=S(b.internalFormat,le,F,b.normalized,b.colorSpace,b.isVideoTexture);K(ne,b);let Z;const ce=b.mipmaps,se=b.isVideoTexture!==!0,ae=de.__version===void 0||te===!0,Pe=oe.dataReady,Ve=x(b,Q);if(b.isDepthTexture)ee=v(b.format===Xi,b.type),ae&&(se?t.texStorage2D(n.TEXTURE_2D,1,ee,Q.width,Q.height):t.texImage2D(n.TEXTURE_2D,0,ee,Q.width,Q.height,0,le,F,null));else if(b.isDataTexture)if(ce.length>0){se&&ae&&t.texStorage2D(n.TEXTURE_2D,Ve,ee,ce[0].width,ce[0].height);for(let ie=0,Le=ce.length;ie<Le;ie++)Z=ce[ie],se?Pe&&t.texSubImage2D(n.TEXTURE_2D,ie,0,0,Z.width,Z.height,le,F,Z.data):t.texImage2D(n.TEXTURE_2D,ie,ee,Z.width,Z.height,0,le,F,Z.data);b.generateMipmaps=!1}else se?(ae&&t.texStorage2D(n.TEXTURE_2D,Ve,ee,Q.width,Q.height),Pe&&Xe(b,Q,le,F)):t.texImage2D(n.TEXTURE_2D,0,ee,Q.width,Q.height,0,le,F,Q.data);else if(b.isCompressedTexture)if(b.isCompressedArrayTexture){se&&ae&&t.texStorage3D(n.TEXTURE_2D_ARRAY,Ve,ee,ce[0].width,ce[0].height,Q.depth);for(let ie=0,Le=ce.length;ie<Le;ie++)if(Z=ce[ie],b.format!==Cn)if(le!==null)if(se){if(Pe)if(b.layerUpdates.size>0){const ze=vf(Z.width,Z.height,b.format,b.type);for(const ge of b.layerUpdates){const st=Z.data.subarray(ge*ze/Z.data.BYTES_PER_ELEMENT,(ge+1)*ze/Z.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,ie,0,0,ge,Z.width,Z.height,1,le,st)}}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,ie,0,0,0,Z.width,Z.height,Q.depth,le,Z.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,ie,ee,Z.width,Z.height,Q.depth,0,Z.data,0,0);else Ne("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else se?Pe&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,ie,0,0,0,Z.width,Z.height,Q.depth,le,F,Z.data):t.texImage3D(n.TEXTURE_2D_ARRAY,ie,ee,Z.width,Z.height,Q.depth,0,le,F,Z.data);b.layerUpdates.size>0&&b.clearLayerUpdates()}else{se&&ae&&t.texStorage2D(n.TEXTURE_2D,Ve,ee,ce[0].width,ce[0].height);for(let ie=0,Le=ce.length;ie<Le;ie++)Z=ce[ie],b.format!==Cn?le!==null?se?Pe&&t.compressedTexSubImage2D(n.TEXTURE_2D,ie,0,0,Z.width,Z.height,le,Z.data):t.compressedTexImage2D(n.TEXTURE_2D,ie,ee,Z.width,Z.height,0,Z.data):Ne("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):se?Pe&&t.texSubImage2D(n.TEXTURE_2D,ie,0,0,Z.width,Z.height,le,F,Z.data):t.texImage2D(n.TEXTURE_2D,ie,ee,Z.width,Z.height,0,le,F,Z.data)}else if(b.isDataArrayTexture)if(se){if(ae&&t.texStorage3D(n.TEXTURE_2D_ARRAY,Ve,ee,Q.width,Q.height,Q.depth),Pe)if(b.layerUpdates.size>0){const ie=vf(Q.width,Q.height,b.format,b.type);for(const Le of b.layerUpdates){const ze=Q.data.subarray(Le*ie/Q.data.BYTES_PER_ELEMENT,(Le+1)*ie/Q.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,Le,Q.width,Q.height,1,le,F,ze)}b.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,Q.width,Q.height,Q.depth,le,F,Q.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,ee,Q.width,Q.height,Q.depth,0,le,F,Q.data);else if(b.isData3DTexture)se?(ae&&t.texStorage3D(n.TEXTURE_3D,Ve,ee,Q.width,Q.height,Q.depth),Pe&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,Q.width,Q.height,Q.depth,le,F,Q.data)):t.texImage3D(n.TEXTURE_3D,0,ee,Q.width,Q.height,Q.depth,0,le,F,Q.data);else if(b.isFramebufferTexture){if(ae)if(se)t.texStorage2D(n.TEXTURE_2D,Ve,ee,Q.width,Q.height);else{let ie=Q.width,Le=Q.height;for(let ze=0;ze<Ve;ze++)t.texImage2D(n.TEXTURE_2D,ze,ee,ie,Le,0,le,F,null),ie>>=1,Le>>=1}}else if(b.isHTMLTexture){if("texElementImage2D"in n){const ie=n.canvas;if(ie.hasAttribute("layoutsubtree")||ie.setAttribute("layoutsubtree","true"),Q.parentNode!==ie){ie.appendChild(Q),u.add(b),ie.onpaint=Le=>{const ze=Le.changedElements;for(const ge of u)ze.includes(ge.image)&&(ge.needsUpdate=!0)},ie.requestPaint();return}if(n.texElementImage2D.length===3)n.texElementImage2D(n.TEXTURE_2D,n.RGBA8,Q);else{const ze=n.RGBA,ge=n.RGBA,st=n.UNSIGNED_BYTE;n.texElementImage2D(n.TEXTURE_2D,0,ze,ge,st,Q)}n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE)}}else if(ce.length>0){if(se&&ae){const ie=Fe(ce[0]);t.texStorage2D(n.TEXTURE_2D,Ve,ee,ie.width,ie.height)}for(let ie=0,Le=ce.length;ie<Le;ie++)Z=ce[ie],se?Pe&&t.texSubImage2D(n.TEXTURE_2D,ie,0,0,le,F,Z):t.texImage2D(n.TEXTURE_2D,ie,ee,le,F,Z);b.generateMipmaps=!1}else if(se){if(ae){const ie=Fe(Q);t.texStorage2D(n.TEXTURE_2D,Ve,ee,ie.width,ie.height)}Pe&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,le,F,Q)}else t.texImage2D(n.TEXTURE_2D,0,ee,le,F,Q);T(b)&&b.mipmapsAutoUpdate===!0&&y(ne),de.__version=oe.version,b.onUpdate&&b.onUpdate(b)}P.__version=b.version}function Pt(P,b,V){if(b.image.length!==6)return;const ne=Me(P,b),te=b.source;t.bindTexture(n.TEXTURE_CUBE_MAP,P.__webglTexture,n.TEXTURE0+V);const oe=i.get(te);if(te.version!==oe.__version||ne===!0){t.activeTexture(n.TEXTURE0+V);const de=Ke.getPrimaries(Ke.workingColorSpace),j=b.colorSpace===Vi?null:Ke.getPrimaries(b.colorSpace),Q=b.colorSpace===Vi||de===j?n.NONE:n.BROWSER_DEFAULT_WEBGL;t.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,b.flipY),t.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,b.premultiplyAlpha),t.pixelStorei(n.UNPACK_ALIGNMENT,b.unpackAlignment),t.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Q);const le=b.isCompressedTexture||b.image[0].isCompressedTexture,F=b.image[0]&&b.image[0].isDataTexture,ee=[];for(let ge=0;ge<6;ge++)!le&&!F?ee[ge]=M(b.image[ge],!0,s.maxCubemapSize):ee[ge]=F?b.image[ge].image:b.image[ge],ee[ge]=Ie(b,ee[ge]);const Z=ee[0],ce=r.convert(b.format,b.colorSpace),se=r.convert(b.type);let ae=S(b.internalFormat,ce,se,b.normalized,b.colorSpace);const Pe=b.isVideoTexture!==!0,Ve=oe.__version===void 0||ne===!0,ie=te.dataReady;let Le=x(b,Z);K(n.TEXTURE_CUBE_MAP,b);let ze;if(b.isDepthTexture){if(ae=v(b.format===Xi,b.type),Ve)if(Pe)t.texStorage2D(n.TEXTURE_CUBE_MAP,1,ae,Z.width,Z.height);else for(let ge=0;ge<6;ge++)t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,0,ae,Z.width,Z.height,0,ce,se,null)}else if(le){Pe&&Ve&&t.texStorage2D(n.TEXTURE_CUBE_MAP,Le,ae,Z.width,Z.height);for(let ge=0;ge<6;ge++){ze=ee[ge].mipmaps;for(let st=0;st<ze.length;st++){const zt=ze[st];b.format!==Cn?ce!==null?Pe?ie&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st,0,0,zt.width,zt.height,ce,zt.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st,ae,zt.width,zt.height,0,zt.data):Ne("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Pe?ie&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st,0,0,zt.width,zt.height,ce,se,zt.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st,ae,zt.width,zt.height,0,ce,se,zt.data)}}}else{if(ze=b.mipmaps,Pe&&Ve){ze.length>0&&Le++;const ge=Fe(ee[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,Le,ae,ge.width,ge.height)}for(let ge=0;ge<6;ge++)if(F){Pe?ie&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,0,0,0,ee[ge].width,ee[ge].height,ce,se,ee[ge].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,0,ae,ee[ge].width,ee[ge].height,0,ce,se,ee[ge].data);for(let st=0;st<ze.length;st++){const Ii=ze[st].image[ge].image;Pe?ie&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st+1,0,0,Ii.width,Ii.height,ce,se,Ii.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st+1,ae,Ii.width,Ii.height,0,ce,se,Ii.data)}}else{Pe?ie&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,0,0,0,ce,se,ee[ge]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,0,ae,ce,se,ee[ge]);for(let st=0;st<ze.length;st++){const zt=ze[st];Pe?ie&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st+1,0,0,ce,se,zt.image[ge]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+ge,st+1,ae,ce,se,zt.image[ge])}}}T(b)&&b.mipmapsAutoUpdate===!0&&y(n.TEXTURE_CUBE_MAP),oe.__version=te.version,b.onUpdate&&b.onUpdate(b)}P.__version=b.version}function at(P,b,V,ne,te,oe){const de=r.convert(V.format,V.colorSpace),j=r.convert(V.type),Q=S(V.internalFormat,de,j,V.normalized,V.colorSpace),le=i.get(b),F=i.get(V);if(F.__renderTarget=b,!le.__hasExternalTextures){const ee=Math.max(1,b.width>>oe),Z=Math.max(1,b.height>>oe);te===n.TEXTURE_3D||te===n.TEXTURE_2D_ARRAY?t.texImage3D(te,oe,Q,ee,Z,b.depth,0,de,j,null):t.texImage2D(te,oe,Q,ee,Z,0,de,j,null)}t.bindFramebuffer(n.FRAMEBUFFER,P),me(b)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,ne,te,F.__webglTexture,0,gt(b)):(te===n.TEXTURE_2D||te>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&te<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,ne,te,F.__webglTexture,oe),t.bindFramebuffer(n.FRAMEBUFFER,null)}function qn(P,b,V){if(n.bindRenderbuffer(n.RENDERBUFFER,P),b.depthBuffer){const ne=b.depthTexture,te=ne&&ne.isDepthTexture?ne.type:null,oe=v(b.stencilBuffer,te),de=b.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;me(b)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,gt(b),oe,b.width,b.height):V?n.renderbufferStorageMultisample(n.RENDERBUFFER,gt(b),oe,b.width,b.height):n.renderbufferStorage(n.RENDERBUFFER,oe,b.width,b.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,de,n.RENDERBUFFER,P)}else{const ne=b.textures;for(let te=0;te<ne.length;te++){const oe=ne[te],de=r.convert(oe.format,oe.colorSpace),j=r.convert(oe.type),Q=S(oe.internalFormat,de,j,oe.normalized,oe.colorSpace);me(b)?a.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,gt(b),Q,b.width,b.height):V?n.renderbufferStorageMultisample(n.RENDERBUFFER,gt(b),Q,b.width,b.height):n.renderbufferStorage(n.RENDERBUFFER,Q,b.width,b.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function Bt(P,b,V){const ne=b.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(n.FRAMEBUFFER,P),!(b.depthTexture&&b.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");const te=i.get(b.depthTexture);te.__renderTarget=b;const oe=ne?b.depthTexture.image[0]:b.depthTexture.image;(!te.__webglTexture||oe.width!==b.width||oe.height!==b.height)&&(oe.width=b.width,oe.height=b.height,b.depthTexture.needsUpdate=!0),ne?pe(b.depthTexture,0):re(b.depthTexture,0);const de=te.__webglTexture,j=gt(b),Q=ne?n.TEXTURE_CUBE_MAP_POSITIVE_X+V:n.TEXTURE_2D,le=b.depthTexture.format===Xi?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;if(b.depthTexture.format===Ki)me(b)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,le,Q,de,0,j):n.framebufferTexture2D(n.FRAMEBUFFER,le,Q,de,0);else if(b.depthTexture.format===Xi)me(b)?a.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,le,Q,de,0,j):n.framebufferTexture2D(n.FRAMEBUFFER,le,Q,de,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function xn(P){const b=i.get(P),V=P.isWebGLCubeRenderTarget===!0;if(b.__boundDepthTexture!==P.depthTexture){const ne=P.depthTexture;if(b.__depthDisposeCallback&&b.__depthDisposeCallback(),ne){const te=()=>{delete b.__boundDepthTexture,delete b.__depthDisposeCallback,ne.removeEventListener("dispose",te)};ne.addEventListener("dispose",te),b.__depthDisposeCallback=te}b.__boundDepthTexture=ne}if(P.depthTexture&&!b.__autoAllocateDepthBuffer)if(V)for(let ne=0;ne<6;ne++)Bt(b.__webglFramebuffer[ne],P,ne);else P.texture.mipmaps.length>0?Bt(b.__webglFramebuffer[0],P,0):Bt(b.__webglFramebuffer,P,0);else if(V){b.__webglDepthbuffer=[];for(let ne=0;ne<6;ne++)if(t.bindFramebuffer(n.FRAMEBUFFER,b.__webglFramebuffer[ne]),b.__webglDepthbuffer[ne]===void 0)b.__webglDepthbuffer[ne]=n.createRenderbuffer(),qn(b.__webglDepthbuffer[ne],P,!1);else{const te=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,oe=b.__webglDepthbuffer[ne];n.bindRenderbuffer(n.RENDERBUFFER,oe),n.framebufferRenderbuffer(n.FRAMEBUFFER,te,n.RENDERBUFFER,oe)}}else if(P.texture.mipmaps.length>0?t.bindFramebuffer(n.FRAMEBUFFER,b.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,b.__webglFramebuffer),b.__webglDepthbuffer===void 0)b.__webglDepthbuffer=n.createRenderbuffer(),qn(b.__webglDepthbuffer,P,!1);else{const te=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,oe=b.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,oe),n.framebufferRenderbuffer(n.FRAMEBUFFER,te,n.RENDERBUFFER,oe)}t.bindFramebuffer(n.FRAMEBUFFER,null)}function _n(P,b,V){const ne=i.get(P);b!==void 0&&at(ne.__webglFramebuffer,P,P.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),V!==void 0&&xn(P)}function Mn(P){const b=P.texture,V=i.get(P),ne=i.get(b);P.addEventListener("dispose",I),C(P);const te=P.textures,oe=P.isWebGLCubeRenderTarget===!0,de=te.length>1;if(de||(ne.__webglTexture===void 0&&(ne.__webglTexture=n.createTexture()),ne.__version=b.version,o.memory.textures++),oe){V.__webglFramebuffer=[];for(let j=0;j<6;j++)if(b.mipmaps.length>0){V.__webglFramebuffer[j]=[];for(let Q=0;Q<b.mipmaps.length;Q++)V.__webglFramebuffer[j][Q]=n.createFramebuffer()}else V.__webglFramebuffer[j]=n.createFramebuffer()}else{if(b.mipmaps.length>0){V.__webglFramebuffer=[];for(let j=0;j<b.mipmaps.length;j++)V.__webglFramebuffer[j]=n.createFramebuffer()}else V.__webglFramebuffer=n.createFramebuffer();if(de)for(let j=0,Q=te.length;j<Q;j++){const le=i.get(te[j]);le.__webglTexture===void 0&&(le.__webglTexture=n.createTexture(),o.memory.textures++)}if(P.samples>0&&me(P)===!1){V.__webglMultisampledFramebuffer=n.createFramebuffer(),V.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,V.__webglMultisampledFramebuffer);for(let j=0;j<te.length;j++){const Q=te[j];V.__webglColorRenderbuffer[j]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,V.__webglColorRenderbuffer[j]);const le=r.convert(Q.format,Q.colorSpace),F=r.convert(Q.type),ee=S(Q.internalFormat,le,F,Q.normalized,Q.colorSpace,P.isXRRenderTarget===!0),Z=gt(P);n.renderbufferStorageMultisample(n.RENDERBUFFER,Z,ee,P.width,P.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+j,n.RENDERBUFFER,V.__webglColorRenderbuffer[j])}n.bindRenderbuffer(n.RENDERBUFFER,null),P.depthBuffer&&(V.__webglDepthRenderbuffer=n.createRenderbuffer(),qn(V.__webglDepthRenderbuffer,P,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if(oe){t.bindTexture(n.TEXTURE_CUBE_MAP,ne.__webglTexture),K(n.TEXTURE_CUBE_MAP,b);for(let j=0;j<6;j++)if(b.mipmaps.length>0)for(let Q=0;Q<b.mipmaps.length;Q++)at(V.__webglFramebuffer[j][Q],P,b,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+j,Q);else at(V.__webglFramebuffer[j],P,b,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+j,0);T(b)?y(n.TEXTURE_CUBE_MAP):b.mipmaps.length>0&&n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAX_LEVEL,b.mipmaps.length-1),t.unbindTexture()}else if(de){for(let j=0,Q=te.length;j<Q;j++){const le=te[j],F=i.get(le);let ee=n.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(ee=P.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(ee,F.__webglTexture),K(ee,le),at(V.__webglFramebuffer,P,le,n.COLOR_ATTACHMENT0+j,ee,0),T(le)&&y(ee)}t.unbindTexture()}else{let j=n.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(j=P.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(j,ne.__webglTexture),K(j,b),b.mipmaps.length>0)for(let Q=0;Q<b.mipmaps.length;Q++)at(V.__webglFramebuffer[Q],P,b,n.COLOR_ATTACHMENT0,j,Q);else at(V.__webglFramebuffer,P,b,n.COLOR_ATTACHMENT0,j,0);T(b)?y(j):b.mipmaps.length>0&&n.texParameteri(j,n.TEXTURE_MAX_LEVEL,b.mipmaps.length-1),t.unbindTexture()}P.depthBuffer&&xn(P)}function B(P){const b=P.textures;for(let V=0,ne=b.length;V<ne;V++){const te=b[V];if(T(te)&&te.mipmapsAutoUpdate===!0){const oe=A(P),de=i.get(te).__webglTexture;t.bindTexture(oe,de),y(oe),t.unbindTexture()}}}const yn=[];function mt(P){if(P.samples>0){if(me(P)===!1){const b=P.textures,V=P.width,ne=P.height;let te=n.COLOR_BUFFER_BIT;const oe=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,de=i.get(P),j=b.length>1;if(j)for(let le=0;le<b.length;le++)t.bindFramebuffer(n.FRAMEBUFFER,de.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+le,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,de.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+le,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,de.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,de.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,de.__webglFramebuffer);for(let le=0;le<b.length;le++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(te|=n.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(te|=n.STENCIL_BUFFER_BIT)),j){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,de.__webglColorRenderbuffer[le]);const F=i.get(b[le]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,F,0)}n.blitFramebuffer(0,0,V,ne,0,0,V,ne,te,n.NEAREST),l===!0&&(yn.length=0,yn.push(n.COLOR_ATTACHMENT0+le),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&yn.push(oe),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,yn))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),j)for(let le=0;le<b.length;le++){t.bindFramebuffer(n.FRAMEBUFFER,de.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+le,n.RENDERBUFFER,de.__webglColorRenderbuffer[le]);const F=i.get(b[le]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,de.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+le,n.TEXTURE_2D,F,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,de.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){const b=P.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[b])}}}function gt(P){return Math.min(s.maxSamples,P.samples)}function me(P){const b=i.get(P);return P.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&b.__useRenderToTexture!==!1}function Lt(P){const b=o.render.frame;h.get(P)!==b&&(h.set(P,b),P.update())}function Ie(P,b){const V=P.colorSpace,ne=P.format,te=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||V!==to&&V!==Vi&&(Ke.getTransfer(V)===ot?(ne!==Cn||te!==vn)&&Ne("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):tt("WebGLTextures: Unsupported texture color space:",V)),b}function Fe(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=Ae,this.resetTextureUnits=W,this.getTextureUnits=J,this.setTextureUnits=he,this.setTexture2D=re,this.setTexture2DArray=ye,this.setTexture3D=Re,this.setTextureCube=pe,this.rebindTextures=_n,this.setupRenderTarget=Mn,this.updateRenderTargetMipmap=B,this.updateMultisampleRenderTarget=mt,this.setupDepthRenderbuffer=xn,this.setupFrameBufferTexture=at,this.useMultisampledRTT=me,this.dispose=N}function SA(n,e){function t(i,s=Vi){let r;const o=Ke.getTransfer(s);if(i===vn)return n.UNSIGNED_BYTE;if(i===Qh)return n.UNSIGNED_SHORT_4_4_4_4;if(i===eu)return n.UNSIGNED_SHORT_5_5_5_1;if(i===zm)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===Gm)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===km)return n.BYTE;if(i===Bm)return n.SHORT;if(i===eo)return n.UNSIGNED_SHORT;if(i===jh)return n.INT;if(i===ai)return n.UNSIGNED_INT;if(i===Rn)return n.FLOAT;if(i===li)return n.HALF_FLOAT;if(i===Hm)return n.ALPHA;if(i===Vm)return n.RGB;if(i===Cn)return n.RGBA;if(i===Ki)return n.DEPTH_COMPONENT;if(i===Xi)return n.DEPTH_STENCIL;if(i===tu)return n.RED;if(i===nu)return n.RED_INTEGER;if(i===Ts)return n.RG;if(i===iu)return n.RG_INTEGER;if(i===su)return n.RGBA_INTEGER;if(i===da||i===fa||i===pa||i===ma)if(o===ot)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===da)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===fa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===pa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===ma)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===da)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===fa)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===pa)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===ma)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Vc||i===$c||i===Wc||i===Xc)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Vc)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===$c)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Wc)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Xc)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===qc||i===Yc||i===Kc||i===Zc||i===Jc||i===Ia||i===jc)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===qc||i===Yc)return o===ot?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Kc)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Zc)return r.COMPRESSED_R11_EAC;if(i===Jc)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Ia)return r.COMPRESSED_RG11_EAC;if(i===jc)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Qc||i===eh||i===th||i===nh||i===ih||i===sh||i===rh||i===oh||i===ah||i===lh||i===ch||i===hh||i===uh||i===dh)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Qc)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===eh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===th)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===nh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===ih)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===sh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===rh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===oh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===ah)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===lh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===ch)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===hh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===uh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===dh)return o===ot?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===fh||i===ph||i===mh)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===fh)return o===ot?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===ph)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===mh)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===gh||i===vh||i===Da||i===xh)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===gh)return r.COMPRESSED_RED_RGTC1_EXT;if(i===vh)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Da)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===xh)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===cr?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:t}}const bA=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,wA=`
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

}`;class EA{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){const i=new r0(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){const t=e.cameras[0].viewport,i=new Xt({vertexShader:bA,fragmentShader:wA,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Ut(new uo(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class AA extends Rs{constructor(e,t){super();const i=this;let s=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,p=null;const _=typeof XRWebGLBinding<"u",m=new EA,g={},M=t.getContextAttributes();let T=null,y=null;const A=[],S=[],v=new Be;let x=null,C=null;const R=new On;R.viewport=new pt;const L=new On;L.viewport=new pt;const I=[R,L],D=new kS;let E=null,N=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(Y){let re=A[Y];return re===void 0&&(re=new Vl,A[Y]=re),re.getTargetRaySpace()},this.getControllerGrip=function(Y){let re=A[Y];return re===void 0&&(re=new Vl,A[Y]=re),re.getGripSpace()},this.getHand=function(Y){let re=A[Y];return re===void 0&&(re=new Vl,A[Y]=re),re.getHandSpace()};function O(Y){const re=S.indexOf(Y.inputSource);if(re===-1)return;const ye=A[re];ye!==void 0&&(ye.update(Y.inputSource,Y.frame,c||o),ye.dispatchEvent({type:Y.type,data:Y.inputSource}))}function U(){s.removeEventListener("select",O),s.removeEventListener("selectstart",O),s.removeEventListener("selectend",O),s.removeEventListener("squeeze",O),s.removeEventListener("squeezestart",O),s.removeEventListener("squeezeend",O),s.removeEventListener("end",U),s.removeEventListener("inputsourceschange",X);for(let Y=0;Y<A.length;Y++){const re=S[Y];re!==null&&(S[Y]=null,A[Y].disconnect(re))}E=null,N=null,m.reset();for(const Y in g)delete g[Y];if(e.setRenderTarget(T),f=null,d=null,u=null,s=null,y=null,Ae.stop(),i.isPresenting=!1,e.setPixelRatio(x),e.setSize(v.width,v.height,!1),C!==null){const Y=C.camera;Y.fov=C.fov,Y.zoom=C.zoom,Y.updateProjectionMatrix(),C=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(Y){r=Y,i.isPresenting===!0&&Ne("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(Y){a=Y,i.isPresenting===!0&&Ne("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(Y){c=Y},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&_&&(u=new XRWebGLBinding(s,t)),u},this.getFrame=function(){return p},this.getSession=function(){return s},this.setSession=async function(Y){if(s=Y,s!==null){if(T=e.getRenderTarget(),s.addEventListener("select",O),s.addEventListener("selectstart",O),s.addEventListener("selectend",O),s.addEventListener("squeeze",O),s.addEventListener("squeezestart",O),s.addEventListener("squeezeend",O),s.addEventListener("end",U),s.addEventListener("inputsourceschange",X),M.xrCompatible!==!0&&await t.makeXRCompatible(),x=e.getPixelRatio(),e.getSize(v),_&&"createProjectionLayer"in XRWebGLBinding.prototype){let ye=null,Re=null,pe=null;M.depth&&(pe=M.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ye=M.stencil?Xi:Ki,Re=M.stencil?cr:ai);const De={colorFormat:t.RGBA8,depthFormat:pe,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(De),s.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),y=new Wn(d.textureWidth,d.textureHeight,{format:Cn,type:vn,depthTexture:new hr(d.textureWidth,d.textureHeight,Re,void 0,void 0,void 0,void 0,void 0,void 0,ye),stencilBuffer:M.stencil,colorSpace:e.outputColorSpace,samples:M.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{const ye={antialias:M.antialias,alpha:!0,depth:M.depth,stencil:M.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,t,ye),s.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new Wn(f.framebufferWidth,f.framebufferHeight,{format:Cn,type:vn,colorSpace:e.outputColorSpace,stencilBuffer:M.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await s.requestReferenceSpace(a),Ae.setContext(s),Ae.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function X(Y){for(let re=0;re<Y.removed.length;re++){const ye=Y.removed[re],Re=S.indexOf(ye);Re>=0&&(S[Re]=null,A[Re].disconnect(ye))}for(let re=0;re<Y.added.length;re++){const ye=Y.added[re];let Re=S.indexOf(ye);if(Re===-1){for(let De=0;De<A.length;De++)if(De>=S.length){S.push(ye),Re=De;break}else if(S[De]===null){S[De]=ye,Re=De;break}if(Re===-1)break}const pe=A[Re];pe&&pe.connect(ye)}}function G(Y,re){re===null?Y.matrixWorld.copy(Y.matrix):Y.matrixWorld.multiplyMatrices(re.matrixWorld,Y.matrix),Y.matrixWorldInverse.copy(Y.matrixWorld).invert()}this.updateCamera=function(Y){if(s===null)return;let re=Y.near,ye=Y.far;m.texture!==null&&(m.depthNear>0&&(re=m.depthNear),m.depthFar>0&&(ye=m.depthFar)),D.near=L.near=R.near=re,D.far=L.far=R.far=ye,(E!==D.near||N!==D.far)&&(s.updateRenderState({depthNear:D.near,depthFar:D.far}),E=D.near,N=D.far),D.layers.mask=Y.layers.mask|6,R.layers.mask=D.layers.mask&-5,L.layers.mask=D.layers.mask&-3;const Re=Y.parent,pe=D.cameras;G(D,Re);for(let De=0;De<pe.length;De++)G(pe[De],Re);D.projectionMatrix.copy(R.projectionMatrix),D.projectionMatrixInverse.copy(R.projectionMatrixInverse),C===null&&Y.isPerspectiveCamera&&(C={camera:Y,fov:Y.fov,zoom:Y.zoom}),W(Y,D,Re)};function W(Y,re,ye){ye===null?Y.matrix.copy(re.matrixWorld):(Y.matrix.copy(ye.matrixWorld),Y.matrix.invert(),Y.matrix.multiply(re.matrixWorld)),Y.matrix.decompose(Y.position,Y.quaternion,Y.scale),Y.updateMatrixWorld(!0),Y.projectionMatrix.copy(re.projectionMatrix),Y.projectionMatrixInverse.copy(re.projectionMatrixInverse),Y.isPerspectiveCamera&&(Y.fov=no*2*Math.atan(1/Y.projectionMatrix.elements[5]),Y.zoom=1)}this.getCamera=function(){return D},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(Y){l=Y,d!==null&&(d.fixedFoveation=Y),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=Y)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(D)},this.getCameraTexture=function(Y){return g[Y]};let J=null;function he(Y,re){if(h=re.getViewerPose(c||o),p=re,h!==null){const ye=h.views;f!==null&&(e.setRenderTargetFramebuffer(y,f.framebuffer),e.setRenderTarget(y));let Re=!1;ye.length!==D.cameras.length&&(D.cameras.length=0,Re=!0);for(let Ce=0;Ce<ye.length;Ce++){const K=ye[Ce];let Me=null;if(f!==null)Me=f.getViewport(K);else{const Xe=u.getViewSubImage(d,K);Me=Xe.viewport,Ce===0&&(e.setRenderTargetTextures(y,Xe.colorTexture,Xe.depthStencilTexture),e.setRenderTarget(y))}let be=I[Ce];be===void 0&&(be=new On,be.layers.enable(Ce),be.viewport=new pt,I[Ce]=be),be.matrix.fromArray(K.transform.matrix),be.matrix.decompose(be.position,be.quaternion,be.scale),be.projectionMatrix.fromArray(K.projectionMatrix),be.projectionMatrixInverse.copy(be.projectionMatrix).invert(),be.viewport.set(Me.x,Me.y,Me.width,Me.height),Ce===0&&(D.matrix.copy(be.matrix),D.matrix.decompose(D.position,D.quaternion,D.scale)),Re===!0&&D.cameras.push(be)}const pe=s.enabledFeatures;if(pe&&pe.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&_){u=i.getBinding();const Ce=u.getDepthInformation(ye[0]);Ce&&Ce.isValid&&Ce.texture&&m.init(Ce,s.renderState)}if(pe&&pe.includes("camera-access")&&_){e.state.unbindTexture(),u=i.getBinding();for(let Ce=0;Ce<ye.length;Ce++){const K=ye[Ce].camera;if(K){let Me=g[K];Me||(Me=new r0,g[K]=Me);const be=u.getCameraImage(K);Me.sourceTexture=be}}}}for(let ye=0;ye<A.length;ye++){const Re=S[ye],pe=A[ye];Re!==null&&pe!==void 0&&pe.update(Re,re,c||o)}J&&J(Y,re),re.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:re}),p=null}const Ae=new c0;Ae.setAnimationLoop(he),this.setAnimationLoop=function(Y){J=Y},this.dispose=function(){}}}const TA=new We,_0=new ke;_0.set(-1,0,0,0,1,0,0,0,1);function RA(n,e){function t(m,g){m.matrixAutoUpdate===!0&&m.updateMatrix(),g.value.copy(m.matrix)}function i(m,g){g.color.getRGB(m.fogColor.value,o0(n)),g.isFog?(m.fogNear.value=g.near,m.fogFar.value=g.far):g.isFogExp2&&(m.fogDensity.value=g.density)}function s(m,g,M,T,y){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(m,g):g.isMeshLambertMaterial?(r(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(m,g),u(m,g)):g.isMeshPhongMaterial?(r(m,g),h(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(m,g),d(m,g),g.isMeshPhysicalMaterial&&f(m,g,y)):g.isMeshMatcapMaterial?(r(m,g),p(m,g)):g.isMeshDepthMaterial?r(m,g):g.isMeshDistanceMaterial?(r(m,g),_(m,g)):g.isMeshNormalMaterial?r(m,g):g.isLineBasicMaterial?(o(m,g),g.isLineDashedMaterial&&a(m,g)):g.isPointsMaterial?l(m,g,M,T):g.isSpriteMaterial?c(m,g):g.isShadowMaterial?(m.color.value.copy(g.color),m.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(m,g){m.opacity.value=g.opacity,g.color&&m.diffuse.value.copy(g.color),g.emissive&&m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(m.map.value=g.map,t(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.bumpMap&&(m.bumpMap.value=g.bumpMap,t(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===Ft&&(m.bumpScale.value*=-1)),g.normalMap&&(m.normalMap.value=g.normalMap,t(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===Ft&&m.normalScale.value.negate()),g.displacementMap&&(m.displacementMap.value=g.displacementMap,t(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias),g.emissiveMap&&(m.emissiveMap.value=g.emissiveMap,t(g.emissiveMap,m.emissiveMapTransform)),g.specularMap&&(m.specularMap.value=g.specularMap,t(g.specularMap,m.specularMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest);const M=e.get(g),T=M.envMap,y=M.envMapRotation;T&&(m.envMap.value=T,m.envMapRotation.value.setFromMatrix4(TA.makeRotationFromEuler(y)).transpose(),T.isCubeTexture&&T.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(_0),m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio),g.lightMap&&(m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,t(g.lightMap,m.lightMapTransform)),g.aoMap&&(m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,t(g.aoMap,m.aoMapTransform))}function o(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map&&(m.map.value=g.map,t(g.map,m.mapTransform))}function a(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,M,T){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*M,m.scale.value=T*.5,g.map&&(m.map.value=g.map,t(g.map,m.uvTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function c(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map&&(m.map.value=g.map,t(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,t(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function h(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,1e-4)}function u(m,g){g.gradientMap&&(m.gradientMap.value=g.gradientMap)}function d(m,g){m.metalness.value=g.metalness,g.metalnessMap&&(m.metalnessMap.value=g.metalnessMap,t(g.metalnessMap,m.metalnessMapTransform)),m.roughness.value=g.roughness,g.roughnessMap&&(m.roughnessMap.value=g.roughnessMap,t(g.roughnessMap,m.roughnessMapTransform)),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)}function f(m,g,M){m.ior.value=g.ior,g.diffuseRoughness>0&&(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,t(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),g.sheen>0&&(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(m.sheenColorMap.value=g.sheenColorMap,t(g.sheenColorMap,m.sheenColorMapTransform)),g.sheenRoughnessMap&&(m.sheenRoughnessMap.value=g.sheenRoughnessMap,t(g.sheenRoughnessMap,m.sheenRoughnessMapTransform))),g.clearcoat>0&&(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(m.clearcoatMap.value=g.clearcoatMap,t(g.clearcoatMap,m.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,t(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(m.clearcoatNormalMap.value=g.clearcoatNormalMap,t(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===Ft&&m.clearcoatNormalScale.value.negate())),g.dispersion>0&&(m.dispersion.value=g.dispersion),g.retroreflectivity>0&&(m.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(m.iridescenceMap.value=g.iridescenceMap,t(g.iridescenceMap,m.iridescenceMapTransform)),g.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,t(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),g.transmission>0&&(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=M.texture,m.transmissionSamplerSize.value.set(M.width,M.height),g.transmissionMap&&(m.transmissionMap.value=g.transmissionMap,t(g.transmissionMap,m.transmissionMapTransform)),m.thickness.value=g.thickness,g.thicknessMap&&(m.thicknessMap.value=g.thicknessMap,t(g.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(m.anisotropyMap.value=g.anisotropyMap,t(g.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap&&(m.specularColorMap.value=g.specularColorMap,t(g.specularColorMap,m.specularColorMapTransform)),g.specularIntensityMap&&(m.specularIntensityMap.value=g.specularIntensityMap,t(g.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,g){g.matcap&&(m.matcap.value=g.matcap)}function _(m,g){const M=e.get(g).light;m.referencePosition.value.setFromMatrixPosition(M.matrixWorld),m.nearDistance.value=M.shadow.camera.near,m.farDistance.value=M.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function CA(n,e,t,i){let s={},r={};function o(M,T){const y=T.program;i.uniformBlockBinding(M,y,s[M.id])}function a(M,T){let y=s[M.id];y===void 0&&(p(M),y=l(M),s[M.id]=y,M.addEventListener("dispose",m));const A=T.program;i.updateUBOMapping(M,A);const S=e.render.frame;r[M.id]!==S&&(c(M),r[M.id]=S)}function l(M){const T=n.createBuffer(),y=M.__size,A=M.usage;return n.bindBuffer(n.UNIFORM_BUFFER,T),n.bufferData(n.UNIFORM_BUFFER,y,A),n.bindBuffer(n.UNIFORM_BUFFER,null),T}function c(M){const T=s[M.id],y=M.uniforms,A=M.__cache;n.bindBuffer(n.UNIFORM_BUFFER,T);for(let S=0,v=y.length;S<v;S++){const x=y[S];if(Array.isArray(x))for(let C=0,R=x.length;C<R;C++)h(x[C],S,C,A);else h(x,S,0,A)}n.bindBuffer(n.UNIFORM_BUFFER,null)}function h(M,T,y,A){if(d(M,T,y,A)===!0){const S=M.__offset,v=M.value;if(Array.isArray(v)){let x=0;for(let C=0;C<v.length;C++){const R=v[C],L=_(R,!0);u(R,M.__data,x),x+=L.storage/Float32Array.BYTES_PER_ELEMENT}}else u(v,M.__data,0);n.bufferSubData(n.UNIFORM_BUFFER,S,M.__data)}}function u(M,T,y){typeof M=="number"||typeof M=="boolean"?T[y]=M:M.isMatrix3?(T[y]=M.elements[0],T[y+1]=M.elements[1],T[y+2]=M.elements[2],T[y+3]=0,T[y+4]=M.elements[3],T[y+5]=M.elements[4],T[y+6]=M.elements[5],T[y+7]=0,T[y+8]=M.elements[6],T[y+9]=M.elements[7],T[y+10]=M.elements[8],T[y+11]=0):ArrayBuffer.isView(M)?T.set(M.subarray(0,T.length-y),y):M.toArray(T,y)}function d(M,T,y,A){const S=M.value,v=T+"_"+y;if(Array.isArray(S)){A[v]===void 0&&(A[v]=[]);const x=A[v];let C=!1;for(let R=0;R<S.length;R++)f(S[R],x,R)===!0&&(C=!0);return C}return f(S,A,v)}function f(M,T,y){if(T[y]===void 0)return typeof M=="number"||typeof M=="boolean"?T[y]=M:ArrayBuffer.isView(M)?T[y]=M.slice():T[y]=M.clone(),!0;{const A=T[y];if(typeof M=="number"||typeof M=="boolean"){if(A!==M)return T[y]=M,!0}else{if(ArrayBuffer.isView(M))return!0;if(A.equals(M)===!1)return A.copy(M),!0}}return!1}function p(M){const T=M.uniforms;let y=0;const A=16;for(let v=0,x=T.length;v<x;v++){const C=Array.isArray(T[v])?T[v]:[T[v]];for(let R=0,L=C.length;R<L;R++){const I=C[R],D=Array.isArray(I.value)?I.value:[I.value],E=Array.isArray(T[v])||Array.isArray(I.value);let N=y;for(let U=0,X=D.length;U<X;U++){const G=D[U],W=_(G,E),J=y%A,he=J%W.boundary,Ae=J+he;y+=he,Ae!==0&&A-Ae<W.storage&&(y+=A-Ae),U===0&&(N=y),y+=W.storage}const O=I.type==="int"?Int32Array:I.type==="uint"?Uint32Array:Float32Array;I.__data=new O((y-N)/Float32Array.BYTES_PER_ELEMENT),I.__offset=N}}const S=y%A;return S>0&&(y+=A-S),M.__size=y,M.__cache={},this}function _(M,T){const y={boundary:0,storage:0};return typeof M=="number"||typeof M=="boolean"?(y.boundary=4,y.storage=4):M.isVector2?(y.boundary=8,y.storage=8):M.isVector3||M.isColor?(y.boundary=16,y.storage=12):M.isVector4?(y.boundary=16,y.storage=16):M.isMatrix3?(y.boundary=16,y.storage=48):M.isMatrix4?(y.boundary=16,y.storage=64):M.isTexture?Ne("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(M)?(y.boundary=16,y.storage=M.byteLength):Ne("WebGLRenderer: Unsupported uniform value type.",M),T===!0&&(y.boundary=16,y.storage=Math.ceil(y.storage/16)*16),y}function m(M){const T=M.target;T.removeEventListener("dispose",m),n.deleteBuffer(s[T.id]),delete s[T.id],delete r[T.id]}function g(){for(const M in s)n.deleteBuffer(s[M]);s={},r={}}return{bind:o,update:a,dispose:g}}const PA=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]);let Zn=null;function LA(){return Zn===null&&(Zn=new Ya(PA,16,16,Ts,li),Zn.name="DFG_LUT",Zn.minFilter=an,Zn.magFilter=an,Zn.wrapS=bi,Zn.wrapT=bi,Zn.generateMipmaps=!1,Zn.needsUpdate=!0),Zn}class IA{constructor(e={}){const{canvas:t=Hy(),context:i=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=vn}=e;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=o;const _=f,m=new Set([su,iu,nu]),g=new Set([vn,ai,eo,cr,Qh,eu]),M=new Uint32Array(4),T=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[]};let A=null,S=null;const v=[],x=[];let C=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Ai,this.toneMappingExposure=1,this.transmissionResolutionScale=1;const R=this;let L=!1,I=null,D=null,E=null,N=null;this._outputColorSpace=Tn;let O=0,U=0,X=null,G=-1,W=null;const J=new pt,he=new pt;let Ae=null;const Y=new Qe(0);let re=0,ye=t.width,Re=t.height,pe=1,De=null,dt=null;const Ce=new pt(0,0,ye,Re),K=new pt(0,0,ye,Re);let Me=!1;const be=new Oa,Xe=new lu;let it=!1,Pt=!1;const at=new We,qn=new z,Bt=new pt,xn={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let _n=!1;function Mn(){return X===null?pe:1}let B=i;function yn(w,k){return t.getContext(w,k)}let mt,gt,me,Lt,Ie,Fe,P,b,V,ne,te,oe,de,j,Q,le,F,ee,Z,ce,se,ae,Pe;try{const w={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${Jh}`),t.addEventListener("webglcontextlost",Le,!1),t.addEventListener("webglcontextrestored",ze,!1),t.addEventListener("webglcontextcreationerror",ge,!1),B===null){const k="webgl2";if(B=yn(k,w),B===null)throw yn(k)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Ve()}catch(w){throw t.removeEventListener("webglcontextlost",Le,!1),t.removeEventListener("webglcontextrestored",ze,!1),t.removeEventListener("webglcontextcreationerror",ge,!1),tt("WebGLRenderer: "+w.message),w}function Ve(){mt=new F1(B),mt.init(),se=new SA(B,mt),gt=new w1(B,mt,e,se),me=new MA(B,mt),gt.reversedDepthBuffer&&d&&me.buffers.depth.setReversed(!0),D=B.createFramebuffer(),E=B.createFramebuffer(),N=B.createFramebuffer(),Lt=new k1(B),Ie=new oA,Fe=new yA(B,mt,me,Ie,gt,se,Lt),P=new N1(R),b=new zS(B),ae=new S1(B,b),V=new U1(B,b,Lt,ae),ne=new z1(B,V,b,ae,Lt),ee=new B1(B,gt,Fe),Q=new E1(Ie),te=new rA(R,P,mt,gt,ae,Q),oe=new RA(R,Ie),de=new lA,j=new pA(mt),F=new y1(R,P,me,ne,p,l),le=new _A(R,ne,gt),Pe=new CA(B,Lt,gt,me),Z=new b1(B,mt,Lt),ce=new O1(B,mt,Lt),Lt.programs=te.programs,R.capabilities=gt,R.extensions=mt,R.properties=Ie,R.renderLists=de,R.shadowMap=le,R.state=me,R.info=Lt}_!==vn&&(C=new H1(_,t.width,t.height,a,s,r));const ie=new AA(R,B);this.xr=ie,this.getContext=function(){return B},this.getContextAttributes=function(){return B.getContextAttributes()},this.forceContextLoss=function(){const w=mt.get("WEBGL_lose_context");w&&w.loseContext()},this.forceContextRestore=function(){const w=mt.get("WEBGL_lose_context");w&&w.restoreContext()},this.getPixelRatio=function(){return pe},this.setPixelRatio=function(w){w!==void 0&&(pe=w,this.setSize(ye,Re,!1))},this.getSize=function(w){return w.set(ye,Re)},this.setSize=function(w,k,q=!0){if(ie.isPresenting){Ne("WebGLRenderer: Can't change size while VR device is presenting.");return}ye=w,Re=k,t.width=Math.floor(w*pe),t.height=Math.floor(k*pe),q===!0&&(t.style.width=w+"px",t.style.height=k+"px"),C!==null&&C.setSize(t.width,t.height),this.setViewport(0,0,w,k)},this.getDrawingBufferSize=function(w){return w.set(ye*pe,Re*pe).floor()},this.setDrawingBufferSize=function(w,k,q){ye=w,Re=k,pe=q,t.width=Math.floor(w*q),t.height=Math.floor(k*q),this.setViewport(0,0,w,k)},this.setEffects=function(w){if(_===vn){tt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(w){for(let k=0;k<w.length;k++)if(w[k].isOutputPass===!0){Ne("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}C.setEffects(w||[])},this.getCurrentViewport=function(w){return w.copy(J)},this.getViewport=function(w){return w.copy(Ce)},this.setViewport=function(w,k,q,H){w.isVector4?Ce.set(w.x,w.y,w.z,w.w):Ce.set(w,k,q,H),me.viewport(J.copy(Ce).multiplyScalar(Mn()).round())},this.getScissor=function(w){return w.copy(K)},this.setScissor=function(w,k,q,H){w.isVector4?K.set(w.x,w.y,w.z,w.w):K.set(w,k,q,H),me.scissor(he.copy(K).multiplyScalar(Mn()).round())},this.getScissorTest=function(){return Me},this.setScissorTest=function(w){me.setScissorTest(Me=w)},this.setOpaqueSort=function(w){De=w},this.setTransparentSort=function(w){dt=w},this.getClearColor=function(w){return w.copy(F.getClearColor())},this.setClearColor=function(){F.setClearColor(...arguments)},this.getClearAlpha=function(){return F.getClearAlpha()},this.setClearAlpha=function(){F.setClearAlpha(...arguments)},this.clear=function(w=!0,k=!0,q=!0){let H=0;if(w){let $=!1;if(X!==null){const fe=X.texture.format;$=m.has(fe)}if($){const fe=X.texture.type,Se=g.has(fe),ue=F.getClearColor(),_e=F.getClearAlpha(),Te=ue.r,Ue=ue.g,qe=ue.b;Se?(M[0]=Te,M[1]=Ue,M[2]=qe,M[3]=_e,B.clearBufferuiv(B.COLOR,0,M)):(T[0]=Te,T[1]=Ue,T[2]=qe,T[3]=_e,B.clearBufferiv(B.COLOR,0,T))}else H|=B.COLOR_BUFFER_BIT}k&&(H|=B.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),q&&(H|=B.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),H!==0&&B.clear(H)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(w){w.setRenderer(this),I=w},this.dispose=function(){t.removeEventListener("webglcontextlost",Le,!1),t.removeEventListener("webglcontextrestored",ze,!1),t.removeEventListener("webglcontextcreationerror",ge,!1),F.dispose(),de.dispose(),j.dispose(),Fe.dispose(),Ie.dispose(),P.dispose(),ne.dispose(),V.dispose(),ae.dispose(),Pe.dispose(),te.dispose(),ie.dispose(),ie.removeEventListener("sessionstart",gu),ie.removeEventListener("sessionend",vu),Qi.stop()};function Le(w){w.preventDefault(),Xd("WebGLRenderer: Context Lost."),L=!0}function ze(){Xd("WebGLRenderer: Context Restored."),L=!1;const w=Lt.autoReset,k=le.enabled,q=le.autoUpdate,H=le.needsUpdate,$=le.type;Ve(),Lt.autoReset=w,le.enabled=k,le.autoUpdate=q,le.needsUpdate=H,le.type=$}function ge(w){tt("WebGLRenderer: A WebGL context could not be created. Reason: ",w.statusMessage)}function st(w){const k=w.target;k.removeEventListener("dispose",st),zt(k)}function zt(w){Ii(w),Ie.remove(w)}function Ii(w){const k=Ie.get(w).programs;k!==void 0&&(k.forEach(function(q){te.releaseProgram(q)}),w.isShaderMaterial&&te.releaseShaderCache(w))}this.renderBufferDirect=function(w,k,q,H,$,fe){k===null&&(k=xn);const Se=$.isMesh&&$.matrixWorld.determinantAffine()<0,ue=Z0(w,k,q,H,$);me.setMaterial(H,Se);let _e=q.index,Te=1;if(H.wireframe===!0){if(_e=V.getWireframeAttribute(q),_e===void 0)return;Te=2}const Ue=q.drawRange,qe=q.attributes.position;let we=Ue.start*Te,Ye=(Ue.start+Ue.count)*Te;fe!==null&&(we=Math.max(we,fe.start*Te),Ye=Math.min(Ye,(fe.start+fe.count)*Te)),_e!==null?(we=Math.max(we,0),Ye=Math.min(Ye,_e.count)):qe!=null&&(we=Math.max(we,0),Ye=Math.min(Ye,qe.count));const wt=Ye-we;if(wt<0||wt===1/0)return;ae.setup($,H,ue,q,_e);let ft,ct=Z;if(_e!==null&&(ft=b.get(_e),ct=ce,ct.setIndex(ft)),$.isMesh)H.wireframe===!0?(me.setLineWidth(H.wireframeLinewidth*Mn()),ct.setMode(B.LINES)):ct.setMode(B.TRIANGLES);else if($.isLine){let qt=H.linewidth;qt===void 0&&(qt=1),me.setLineWidth(qt*Mn()),$.isLineSegments?ct.setMode(B.LINES):$.isLineLoop?ct.setMode(B.LINE_LOOP):ct.setMode(B.LINE_STRIP)}else $.isPoints?ct.setMode(B.POINTS):$.isSprite&&ct.setMode(B.TRIANGLES);if($.isBatchedMesh)if(mt.get("WEBGL_multi_draw"))ct.renderMultiDraw($._multiDrawStarts,$._multiDrawCounts,$._multiDrawCount);else{const qt=$._multiDrawStarts,Ee=$._multiDrawCounts,tn=$._multiDrawCount,et=_e?b.get(_e).bytesPerElement:1,es=Ie.get(H).currentProgram.getUniforms();for(let Yt=0;Yt<tn;Yt++)es.setValue(B,"_gl_DrawID",Yt),ct.render(qt[Yt]/et,Ee[Yt])}else if($.isInstancedMesh)ct.renderInstances(we,wt,$.count);else if(q.isInstancedBufferGeometry){const qt=q._maxInstanceCount!==void 0?q._maxInstanceCount:1/0,Ee=Math.min(q.instanceCount,qt);ct.renderInstances(we,wt,Ee)}else ct.render(we,wt)};function mu(w,k,q,H){I!==null&&w.isNodeMaterial&&I.setObject(H,w),it===!0&&Q.setState(w,q,!1),w.transparent===!0&&w.side===ii&&w.forceSinglePass===!1?(w.side=Ft,w.needsUpdate=!0,vr(w,k,H),w.side=As,w.needsUpdate=!0,vr(w,k,H),w.side=ii):vr(w,k,H)}this.compile=function(w,k,q=null){q===null&&(q=w),I!==null&&I.renderStart(w,k,q),S=j.get(q),S.init(k),x.push(S),q.traverseVisible(function($){$.isLight&&$.layers.test(k.layers)&&(S.pushLight($),$.castShadow&&S.pushShadow($))}),w!==q&&w.traverseVisible(function($){$.isLight&&$.layers.test(k.layers)&&(S.pushLight($),$.castShadow&&S.pushShadow($))}),S.setupLights(),I!==null&&I.updateLights(S.state.lightsArray),Pt=this.localClippingEnabled,it=Q.init(this.clippingPlanes,Pt),it===!0&&Q.setGlobalState(this.clippingPlanes,k),I!==null&&le.render(S.state.shadowsArray,q,k);const H=new Set;return w.traverse(function($){if(!($.isMesh||$.isPoints||$.isLine||$.isSprite))return;const fe=$.material;if(fe)if(Array.isArray(fe))for(let Se=0;Se<fe.length;Se++){const ue=fe[Se];mu(ue,q,k,$),H.add(ue)}else mu(fe,q,k,$),H.add(fe)}),S=x.pop(),I!==null&&I.renderEnd(),H},this.compileAsync=function(w,k,q=null){const H=this.compile(w,k,q);return new Promise($=>{function fe(){if(H.forEach(function(Se){const _e=Ie.get(Se).currentProgram;(_e===void 0||_e.isReady())&&H.delete(Se)}),H.size===0){$(w);return}setTimeout(fe,10)}mt.get("KHR_parallel_shader_compile")!==null?fe():setTimeout(fe,10)})};let el=null;function Y0(w){el&&el(w)}function gu(){Qi.stop()}function vu(){Qi.start()}const Qi=new c0;Qi.setAnimationLoop(Y0),typeof self<"u"&&Qi.setContext(self),this.setAnimationLoop=function(w){el=w,ie.setAnimationLoop(w),w===null?Qi.stop():Qi.start()},ie.addEventListener("sessionstart",gu),ie.addEventListener("sessionend",vu),this.render=function(w,k){if(k!==void 0&&k.isCamera!==!0){tt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(L===!0)return;I!==null&&I.renderStart(w,k);const q=ie.enabled===!0&&ie.isPresenting===!0,H=C!==null&&(X===null||q)&&C.begin(R,X);if(w.matrixWorldAutoUpdate===!0&&w.updateMatrixWorld(),k.parent===null&&k.matrixWorldAutoUpdate===!0&&k.updateMatrixWorld(),ie.enabled===!0&&ie.isPresenting===!0&&(C===null||C.isCompositing()===!1)&&(ie.cameraAutoUpdate===!0&&ie.updateCamera(k),k=ie.getCamera()),w.isScene===!0&&w.onBeforeRender(R,w,k,X),S=j.get(w,x.length),S.init(k),S.state.textureUnits=Fe.getTextureUnits(),x.push(S),at.multiplyMatrices(k.projectionMatrix,k.matrixWorldInverse),k.isArrayCamera?Xe.setFromArrayCamera(k):be.setFromProjectionMatrix(at,Gn,k.reversedDepth),Pt=this.localClippingEnabled,it=Q.init(this.clippingPlanes,Pt),A=de.get(w,v.length),A.init(),v.push(A),this.info.render.frame++,ie.enabled===!0&&ie.isPresenting===!0){const Se=R.xr.getDepthSensingMesh();Se!==null&&tl(Se,k,-1/0,R.sortObjects)}tl(w,k,0,R.sortObjects),A.finish(),I!==null&&I.updateLights(S.state.lightsArray),R.sortObjects===!0&&A.sort(De,dt),_n=ie.enabled===!1||ie.isPresenting===!1||ie.hasDepthSensing()===!1,_n&&F.addToRenderList(A,w),this.info.autoReset===!0&&this.info.reset(),it===!0&&Q.beginShadows();const $=S.state.shadowsArray;if(le.render($,w,k),it===!0&&Q.endShadows(),(H&&C.hasRenderPass())===!1){const Se=A.opaque,ue=A.transmissive;if(S.setupLights(),k.isArrayCamera){const _e=k.cameras;if(ue.length>0)for(let Te=0,Ue=_e.length;Te<Ue;Te++){const qe=_e[Te];_u(Se,ue,w,qe)}_n&&F.render(w);for(let Te=0,Ue=_e.length;Te<Ue;Te++){const qe=_e[Te];xu(A,w,qe,qe.viewport)}}else ue.length>0&&_u(Se,ue,w,k),_n&&F.render(w),xu(A,w,k)}X!==null&&U===0&&(Fe.updateMultisampleRenderTarget(X),Fe.updateRenderTargetMipmap(X)),H&&C.end(R),w.isScene===!0&&w.onAfterRender(R,w,k),ae.resetDefaultState(),G=-1,W=null,x.pop(),x.length>0?(S=x[x.length-1],Fe.setTextureUnits(S.state.textureUnits),it===!0&&Q.setGlobalState(R.clippingPlanes,S.state.camera)):S=null,v.pop(),v.length>0?A=v[v.length-1]:A=null,I!==null&&I.renderEnd()};function tl(w,k,q,H){if(w.visible===!1)return;if(w.layers.test(k.layers)){if(w.isGroup)q=w.renderOrder;else if(w.isLOD)w.autoUpdate===!0&&w.update(k);else if(w.isLight)S.pushLight(w),w.castShadow&&S.pushShadow(w);else if(w.isSprite){const Se=k.isArrayCamera?Xe:be;if(!w.frustumCulled||w.intersectsFrustum(Se)){H&&Bt.setFromMatrixPosition(w.matrixWorld).applyMatrix4(at);const ue=ne.update(w),_e=w.material;_e.visible&&A.push(w,ue,_e,q,Bt.z,null,k)}}else if(w.isMesh||w.isLine||w.isPoints){const Se=k.isArrayCamera?Xe:be;if(!w.frustumCulled||w.intersectsFrustum(Se)){const ue=ne.update(w),_e=w.material;if(H&&(w.boundingSphere!==void 0?(w.boundingSphere===null&&w.computeBoundingSphere(),Bt.copy(w.boundingSphere.center)):(ue.boundingSphere===null&&ue.computeBoundingSphere(),Bt.copy(ue.boundingSphere.center)),Bt.applyMatrix4(w.matrixWorld).applyMatrix4(at)),Array.isArray(_e)){const Te=ue.groups;for(let Ue=0,qe=Te.length;Ue<qe;Ue++){const we=Te[Ue],Ye=_e[we.materialIndex];Ye&&Ye.visible&&A.push(w,ue,Ye,q,Bt.z,we,k)}}else _e.visible&&A.push(w,ue,_e,q,Bt.z,null,k)}}}const fe=w.children;for(let Se=0,ue=fe.length;Se<ue;Se++)tl(fe[Se],k,q,H)}function xu(w,k,q,H){const{opaque:$,transmissive:fe,transparent:Se}=w;S.setupLightsView(q),it===!0&&Q.setGlobalState(R.clippingPlanes,q),H&&me.viewport(J.copy(H)),$.length>0&&mo($,k,q),fe.length>0&&mo(fe,k,q),Se.length>0&&mo(Se,k,q),me.buffers.depth.setTest(!0),me.buffers.depth.setMask(!0),me.buffers.color.setMask(!0),me.setPolygonOffset(!1)}function _u(w,k,q,H){if((q.isScene===!0?q.overrideMaterial:null)!==null)return;if(S.state.transmissionRenderTarget[H.id]===void 0){const we=mt.has("EXT_color_buffer_half_float")||mt.has("EXT_color_buffer_float");S.state.transmissionRenderTarget[H.id]=new Wn(1,1,{generateMipmaps:!0,type:we?li:vn,minFilter:Wi,samples:Math.max(4,gt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Ke.workingColorSpace})}const fe=S.state.transmissionRenderTarget[H.id],Se=H.viewport||J;fe.setSize(Se.z*R.transmissionResolutionScale,Se.w*R.transmissionResolutionScale);const ue=R.getRenderTarget(),_e=R.getActiveCubeFace(),Te=R.getActiveMipmapLevel();R.setRenderTarget(fe),R.getClearColor(Y),re=R.getClearAlpha(),re<1&&R.setClearColor(16777215,.5),R.clear(),_n&&F.render(q);const Ue=R.toneMapping;R.toneMapping=Ai;const qe=H.viewport;if(H.viewport!==void 0&&(H.viewport=void 0),S.setupLightsView(H),it===!0&&Q.setGlobalState(R.clippingPlanes,H),mo(w,q,H),Fe.updateMultisampleRenderTarget(fe),Fe.updateRenderTargetMipmap(fe),mt.has("WEBGL_multisampled_render_to_texture")===!1){let we=!1;for(let Ye=0,wt=k.length;Ye<wt;Ye++){const ft=k[Ye],{object:ct,geometry:qt,material:Ee,group:tn}=ft;if(Ee.side===ii&&ct.layers.test(H.layers)){const et=Ee.side;Ee.side=Ft,Ee.needsUpdate=!0,Mu(ct,q,H,qt,Ee,tn),Ee.side=et,Ee.needsUpdate=!0,we=!0}}we===!0&&(Fe.updateMultisampleRenderTarget(fe),Fe.updateRenderTargetMipmap(fe))}R.setRenderTarget(ue,_e,Te),R.setClearColor(Y,re),qe!==void 0&&(H.viewport=qe),R.toneMapping=Ue}function mo(w,k,q){const H=k.isScene===!0?k.overrideMaterial:null;for(let $=0,fe=w.length;$<fe;$++){const Se=w[$],{object:ue,geometry:_e,group:Te}=Se;let Ue=Se.material;Ue.allowOverride===!0&&H!==null&&(Ue=H),ue.layers.test(q.layers)&&Mu(ue,k,q,_e,Ue,Te)}}function Mu(w,k,q,H,$,fe){I!==null&&$.isNodeMaterial&&I.setObject(w,$),w.onBeforeRender(R,k,q,H,$,fe),w.modelViewMatrix.multiplyMatrices(q.matrixWorldInverse,w.matrixWorld),w.normalMatrix.getNormalMatrix(w.modelViewMatrix),$.onBeforeRender(R,k,q,H,w,fe),$.transparent===!0&&$.side===ii&&$.forceSinglePass===!1?($.side=Ft,$.needsUpdate=!0,R.renderBufferDirect(q,k,H,$,w,fe),$.side=As,$.needsUpdate=!0,R.renderBufferDirect(q,k,H,$,w,fe),$.side=ii):R.renderBufferDirect(q,k,H,$,w,fe),w.onAfterRender(R,k,q,H,$,fe)}function yu(w){let k=0;for(const q of w)q.texture!==null&&k++;return k}function vr(w,k,q){k.isScene!==!0&&(k=xn);const H=Ie.get(w),$=S.state.lights,fe=S.state.shadowsArray,Se=$.state.version,ue=te.getParameters(w,$.state,fe,k,q,S.state.lightProbeGridArray),_e=te.getProgramCacheKey(ue);let Te=H.programs;H.environment=w.isMeshStandardMaterial||w.isMeshLambertMaterial||w.isMeshPhongMaterial?k.environment:null,H.fog=k.fog;const Ue=w.isMeshStandardMaterial||w.isMeshLambertMaterial&&!w.envMap||w.isMeshPhongMaterial&&!w.envMap;H.envMap=P.get(w.envMap||H.environment,Ue),H.envMapRotation=H.environment!==null&&w.envMap===null?k.environmentRotation:w.envMapRotation,Te===void 0&&(w.addEventListener("dispose",st),Te=new Map,H.programs=Te,H.programVariants=new Map);let qe=Te.get(_e);if(qe!==void 0){if(H.currentProgram===qe&&H.lightsStateVersion===Se)return bu(w,ue),qe}else ue.uniforms=te.getUniforms(w),I!==null&&w.isNodeMaterial&&I.build(w,q,ue),w.onBeforeCompile(ue,R),qe=te.acquireProgram(ue,_e),Te.set(_e,qe),H.uniforms=ue.uniforms;const we=H.uniforms;return(!w.isShaderMaterial&&!w.isRawShaderMaterial||w.clipping===!0)&&(we.clippingPlanes=Q.uniform),bu(w,ue),H.needsLights=j0(w),H.lightsStateVersion=Se,H.needsLights&&(we.ambientLightColor.value=$.state.ambient,we.lightProbe.value=$.state.probe,we.sunLights.value=$.state.sun,we.sunLightShadows.value=$.state.sunShadow,we.directionalLights.value=$.state.directional,we.directionalLightShadows.value=$.state.directionalShadow,we.spotLights.value=$.state.spot,we.spotLightShadows.value=$.state.spotShadow,we.rectAreaLights.value=$.state.rectArea,we.ltc_1.value=$.state.rectAreaLTC1,we.ltc_2.value=$.state.rectAreaLTC2,we.pointLights.value=$.state.point,we.pointLightShadows.value=$.state.pointShadow,we.hemisphereLights.value=$.state.hemi,we.sunShadowMatrix.value=$.state.sunShadowMatrix,we.sunShadowCascade.value=$.state.sunShadowCascade,we.directionalShadowMatrix.value=$.state.directionalShadowMatrix,we.spotLightMatrix.value=$.state.spotLightMatrix,we.spotLightMap.value=$.state.spotLightMap,we.pointShadowMatrix.value=$.state.pointShadowMatrix),H.numLightProbeGrids=yu(S.state.lightProbeGridArray),H.currentProgram=qe,H.uniformsList=null,qe}function K0(w,k,q,H,$){const fe=Ie.get(w),Se=fe.currentProgram.id+","+H+","+$;let ue=fe.programVariants.get(Se);return ue===void 0?(ue=vr(w,k,q),fe.programVariants.set(Se,ue)):(fe.currentProgram=ue,fe.uniformsList=null,fe.outputColorSpace=H,fe.toneMapping=$),ue}function Su(w){if(w.uniformsList===null){const k=w.currentProgram.getUniforms();w.uniformsList=va.seqWithValue(k.seq,w.uniforms)}return w.uniformsList}function bu(w,k){const q=Ie.get(w);q.outputColorSpace=k.outputColorSpace,q.batching=k.batching,q.batchingColor=k.batchingColor,q.instancing=k.instancing,q.instancingColor=k.instancingColor,q.instancingMorph=k.instancingMorph,q.skinning=k.skinning,q.morphTargets=k.morphTargets,q.morphNormals=k.morphNormals,q.morphColors=k.morphColors,q.morphTargetsCount=k.morphTargetsCount,q.numClippingPlanes=k.numClippingPlanes,q.numIntersection=k.numClipIntersection,q.vertexAlphas=k.vertexAlphas,q.vertexTangents=k.vertexTangents,q.toneMapping=k.toneMapping}function Z0(w,k,q,H,$){k.isScene!==!0&&(k=xn),Fe.resetTextureUnits();const fe=k.fog,Se=H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial?k.environment:null,ue=X===null?R.outputColorSpace:X.isXRRenderTarget===!0?X.texture.colorSpace:Ke.workingColorSpace,_e=H.isMeshStandardMaterial||H.isMeshLambertMaterial&&!H.envMap||H.isMeshPhongMaterial&&!H.envMap,Te=P.get(H.envMap||Se,_e),Ue=H.vertexColors===!0&&!!q.attributes.color&&q.attributes.color.itemSize===4,qe=!!q.attributes.tangent&&(!!H.normalMap||H.anisotropy>0),we=!!q.morphAttributes.position,Ye=!!q.morphAttributes.normal,wt=!!q.morphAttributes.color;let ft=Ai;H.toneMapped&&(X===null||X.isXRRenderTarget===!0)&&(ft=R.toneMapping);const ct=q.morphAttributes.position||q.morphAttributes.normal||q.morphAttributes.color,qt=ct!==void 0?ct.length:0,Ee=Ie.get(H),tn=S.state.lights;if(it===!0&&(Pt===!0||w!==W)){const vt=w===W&&H.id===G;Q.setState(H,w,vt)}let et=!1,es=!1;H.version===Ee.__version?Ee.needsLights&&Ee.lightsStateVersion!==tn.state.version||$.isBatchedMesh&&Ee.batching===!1||!$.isBatchedMesh&&Ee.batching===!0||$.isBatchedMesh&&Ee.batchingColor===!0&&$._colorsTexture===null||$.isBatchedMesh&&Ee.batchingColor===!1&&$._colorsTexture!==null||$.isInstancedMesh&&Ee.instancing===!1||!$.isInstancedMesh&&Ee.instancing===!0||$.isSkinnedMesh&&Ee.skinning===!1||!$.isSkinnedMesh&&Ee.skinning===!0||$.isInstancedMesh&&Ee.instancingColor===!0&&$.instanceColor===null||$.isInstancedMesh&&Ee.instancingColor===!1&&$.instanceColor!==null||$.isInstancedMesh&&Ee.instancingMorph===!0&&$.morphTexture===null||$.isInstancedMesh&&Ee.instancingMorph===!1&&$.morphTexture!==null||Ee.envMap!==Te||H.fog===!0&&Ee.fog!==fe||Ee.numClippingPlanes!==void 0&&(Ee.numClippingPlanes!==Q.numPlanes||Ee.numIntersection!==Q.numIntersection)||Ee.vertexAlphas!==Ue||Ee.vertexTangents!==qe||Ee.morphTargets!==we||Ee.morphNormals!==Ye||Ee.morphColors!==wt||Ee.morphTargetsCount!==qt||Ee.numLightProbeGrids!==yu(S.state.lightProbeGridArray)?et=!0:(Ee.outputColorSpace!==ue||Ee.toneMapping!==ft)&&(es=!0):(et=!0,Ee.__version=H.version);let Yt=Ee.currentProgram;(et===!0||es===!0)&&(Yt=es===!0?K0(H,k,$,ue,ft):vr(H,k,$),I&&H.isNodeMaterial&&I.onUpdateProgram(H,Yt,Ee));let go=!1,Di=!1,ts=!1;const je=Yt.getUniforms(),$t=Ee.uniforms;if(me.useProgram(Yt.program)&&(go=!0,Di=!0,ts=!0),H.id!==G&&(G=H.id,Di=!0),go||W!==w){me.buffers.depth.getReversed()&&w.reversedDepth!==!0&&(w._reversedDepth=!0,w.updateProjectionMatrix()),je.setValue(B,"projectionMatrix",w.projectionMatrix),je.setValue(B,"viewMatrix",w.matrixWorldInverse);const Gt=je.map.cameraPosition;Gt!==void 0&&Gt.setValue(B,qn.setFromMatrixPosition(w.matrixWorld)),gt.logarithmicDepthBuffer&&je.setValue(B,"logDepthBufFC",2/(Math.log(w.far+1)/Math.LN2)),(H.isMeshPhongMaterial||H.isMeshToonMaterial||H.isMeshLambertMaterial||H.isMeshBasicMaterial||H.isMeshStandardMaterial||H.isShaderMaterial)&&je.setValue(B,"isOrthographic",w.isOrthographicCamera===!0),W!==w&&(W=w,Di=!0,ts=!0)}if(Ee.needsLights&&(tn.state.sunShadowMap.length>0&&je.setValue(B,"sunShadowMap",tn.state.sunShadowMap,Fe),tn.state.directionalShadowMap.length>0&&je.setValue(B,"directionalShadowMap",tn.state.directionalShadowMap,Fe),tn.state.spotShadowMap.length>0&&je.setValue(B,"spotShadowMap",tn.state.spotShadowMap,Fe),tn.state.pointShadowMap.length>0&&je.setValue(B,"pointShadowMap",tn.state.pointShadowMap,Fe)),$.isSkinnedMesh){je.setOptional(B,$,"bindMatrix"),je.setOptional(B,$,"bindMatrixInverse");const vt=$.skeleton;vt&&(vt.boneTexture===null&&vt.computeBoneTexture(),je.setValue(B,"boneTexture",vt.boneTexture,Fe))}$.isBatchedMesh&&(je.setOptional(B,$,"batchingTexture"),je.setValue(B,"batchingTexture",$._matricesTexture,Fe),je.setOptional(B,$,"batchingIdTexture"),je.setValue(B,"batchingIdTexture",$._indirectTexture,Fe),je.setOptional(B,$,"batchingColorTexture"),$._colorsTexture!==null&&je.setValue(B,"batchingColorTexture",$._colorsTexture,Fe));const In=q.morphAttributes;if((In.position!==void 0||In.normal!==void 0||In.color!==void 0)&&ee.update($,q,Yt),(Di||Ee.receiveShadow!==$.receiveShadow)&&(Ee.receiveShadow=$.receiveShadow,je.setValue(B,"receiveShadow",$.receiveShadow)),(H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial)&&H.envMap===null&&k.environment!==null&&($t.envMapIntensity.value=k.environmentIntensity),$t.dfgLUT!==void 0&&($t.dfgLUT.value=LA()),Di){if(je.setValue(B,"toneMappingExposure",R.toneMappingExposure),Ee.needsLights&&J0($t,ts),fe&&H.fog===!0&&oe.refreshFogUniforms($t,fe),oe.refreshMaterialUniforms($t,H,pe,Re,S.state.transmissionRenderTarget[w.id]),Ee.needsLights&&Ee.numLightProbeGrids>0){const vt=y;let Gt=0;for(const ui of S.state.lightProbeGridArray)ui.texture!==null&&(vt.textures[Gt]=ui.texture,vt.min[Gt]=ui.boundingBox.min,vt.max[Gt]=ui.boundingBox.max,vt.resolution[Gt]=ui.resolution,Gt++);for(const ui in vt)vt[ui].length=Gt;$t.probesSH.value=vt.textures,$t.probesMin.value=vt.min,$t.probesMax.value=vt.max,$t.probesResolution.value=vt.resolution}va.upload(B,Su(Ee),$t,Fe)}if(H.isShaderMaterial&&H.uniformsNeedUpdate===!0&&(va.upload(B,Su(Ee),$t,Fe),H.uniformsNeedUpdate=!1),H.isSpriteMaterial&&je.setValue(B,"center",$.center),je.setValue(B,"modelViewMatrix",$.modelViewMatrix),je.setValue(B,"normalMatrix",$.normalMatrix),je.setValue(B,"modelMatrix",$.matrixWorld),H.uniformsGroups!==void 0){const vt=H.uniformsGroups;for(let Gt=0,ui=vt.length;Gt<ui;Gt++){const Eu=vt[Gt];Pe.update(Eu,Yt),Pe.bind(Eu,Yt)}}return Yt}function J0(w,k){w.ambientLightColor.needsUpdate=k,w.lightProbe.needsUpdate=k,w.sunLights.needsUpdate=k,w.sunLightShadows.needsUpdate=k,w.directionalLights.needsUpdate=k,w.directionalLightShadows.needsUpdate=k,w.pointLights.needsUpdate=k,w.pointLightShadows.needsUpdate=k,w.spotLights.needsUpdate=k,w.spotLightShadows.needsUpdate=k,w.rectAreaLights.needsUpdate=k,w.hemisphereLights.needsUpdate=k}function j0(w){return w.isMeshLambertMaterial||w.isMeshToonMaterial||w.isMeshPhongMaterial||w.isMeshStandardMaterial||w.isShadowMaterial||w.isShaderMaterial&&w.lights===!0}this.getActiveCubeFace=function(){return O},this.getActiveMipmapLevel=function(){return U},this.getRenderTarget=function(){return X},this.setRenderTargetTextures=function(w,k,q){const H=Ie.get(w);H.__autoAllocateDepthBuffer=w.resolveDepthBuffer===!1,H.__autoAllocateDepthBuffer===!1&&(H.__useRenderToTexture=!1),Ie.get(w.texture).__webglTexture=k,Ie.get(w.depthTexture).__webglTexture=H.__autoAllocateDepthBuffer?void 0:q,H.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(w,k){const q=Ie.get(w);q.__webglFramebuffer=k,q.__useDefaultFramebuffer=k===void 0},this.setRenderTarget=function(w,k=0,q=0){X=w,O=k,U=q;let H=null,$=!1,fe=!1;if(w){const ue=Ie.get(w);if(ue.__useDefaultFramebuffer!==void 0){me.bindFramebuffer(B.FRAMEBUFFER,ue.__webglFramebuffer),J.copy(w.viewport),he.copy(w.scissor),Ae=w.scissorTest,me.viewport(J),me.scissor(he),me.setScissorTest(Ae),G=-1;return}else if(ue.__webglFramebuffer===void 0)Fe.setupRenderTarget(w);else if(ue.__hasExternalTextures)Fe.rebindTextures(w,Ie.get(w.texture).__webglTexture,Ie.get(w.depthTexture).__webglTexture);else if(w.depthBuffer){const Ue=w.depthTexture;if(ue.__boundDepthTexture!==Ue){if(Ue!==null&&Ie.has(Ue)&&(w.width!==Ue.image.width||w.height!==Ue.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Fe.setupDepthRenderbuffer(w)}}const _e=w.texture;(_e.isData3DTexture||_e.isDataArrayTexture||_e.isCompressedArrayTexture)&&(fe=!0);const Te=Ie.get(w).__webglFramebuffer;w.isWebGLCubeRenderTarget?(Array.isArray(Te[k])?H=Te[k][q]:H=Te[k],$=!0):w.samples>0&&Fe.useMultisampledRTT(w)===!1?H=Ie.get(w).__webglMultisampledFramebuffer:Array.isArray(Te)?H=Te[q]:H=Te,J.copy(w.viewport),he.copy(w.scissor),Ae=w.scissorTest}else J.copy(Ce).multiplyScalar(pe).floor(),he.copy(K).multiplyScalar(pe).floor(),Ae=Me;if(q!==0&&(H=D),me.bindFramebuffer(B.FRAMEBUFFER,H)&&me.drawBuffers(w,H),me.viewport(J),me.scissor(he),me.setScissorTest(Ae),$){const ue=Ie.get(w.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_CUBE_MAP_POSITIVE_X+k,ue.__webglTexture,q)}else if(fe){const ue=k;for(let _e=0;_e<w.textures.length;_e++){const Te=Ie.get(w.textures[_e]);B.framebufferTextureLayer(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0+_e,Te.__webglTexture,q,ue)}}else if(w!==null&&q!==0){const ue=Ie.get(w.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,ue.__webglTexture,q)}G=-1};function wu(w){const k=Ie.get(w);return(k.__readFormat!==w.format||k.__readType!==w.type)&&(k.__readFormat=w.format,k.__readType=w.type,k.__formatReadable=gt.textureFormatReadable(w.format),k.__typeReadable=gt.textureTypeReadable(w.type)),k}this.readRenderTargetPixels=function(w,k,q,H,$,fe,Se,ue=0){if(!(w&&w.isWebGLRenderTarget)){tt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let _e=Ie.get(w).__webglFramebuffer;if(w.isWebGLCubeRenderTarget&&Se!==void 0&&(_e=_e[Se],Array.isArray(_e)&&(_e=_e[0])),_e){me.bindFramebuffer(B.FRAMEBUFFER,_e);try{const Te=w.textures[ue],Ue=Te.format,qe=Te.type;w.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+ue);const we=wu(Te);if(we.__formatReadable===!1){tt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(we.__typeReadable===!1){tt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}k>=0&&k<=w.width-H&&q>=0&&q<=w.height-$&&B.readPixels(k,q,H,$,se.convert(Ue),se.convert(qe),fe)}finally{const Te=X!==null?Ie.get(X).__webglFramebuffer:null;me.bindFramebuffer(B.FRAMEBUFFER,Te)}}},this.readRenderTargetPixelsAsync=async function(w,k,q,H,$,fe,Se,ue=0){if(!(w&&w.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let _e=Ie.get(w).__webglFramebuffer;if(w.isWebGLCubeRenderTarget&&Se!==void 0&&(_e=_e[Se],Array.isArray(_e)&&(_e=_e[0])),_e)if(k>=0&&k<=w.width-H&&q>=0&&q<=w.height-$){me.bindFramebuffer(B.FRAMEBUFFER,_e);const Te=w.textures[ue],Ue=Te.format,qe=Te.type;w.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+ue);const we=wu(Te);if(we.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(we.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");const Ye=B.createBuffer();B.bindBuffer(B.PIXEL_PACK_BUFFER,Ye),B.bufferData(B.PIXEL_PACK_BUFFER,fe.byteLength,B.STREAM_READ),B.readPixels(k,q,H,$,se.convert(Ue),se.convert(qe),0),B.bindBuffer(B.PIXEL_PACK_BUFFER,null);const wt=X!==null?Ie.get(X).__webglFramebuffer:null;me.bindFramebuffer(B.FRAMEBUFFER,wt);const ft=B.fenceSync(B.SYNC_GPU_COMMANDS_COMPLETE,0);return B.flush(),await Vy(B,ft,4),B.bindBuffer(B.PIXEL_PACK_BUFFER,Ye),B.getBufferSubData(B.PIXEL_PACK_BUFFER,0,fe),B.bindBuffer(B.PIXEL_PACK_BUFFER,null),B.deleteBuffer(Ye),B.deleteSync(ft),fe}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(w,k=null,q=0){const H=Math.pow(2,-q),$=Math.floor(w.image.width*H),fe=Math.floor(w.image.height*H),Se=k!==null?k.x:0,ue=k!==null?k.y:0;Fe.setTexture2D(w,0),B.copyTexSubImage2D(B.TEXTURE_2D,q,0,0,Se,ue,$,fe),me.unbindTexture()},this.copyTextureToTexture=function(w,k,q=null,H=null,$=0,fe=0){let Se,ue,_e,Te,Ue,qe,we,Ye,wt;const ft=w.isCompressedTexture?w.mipmaps[fe]:w.image;if(q!==null)Se=q.max.x-q.min.x,ue=q.max.y-q.min.y,_e=q.isBox3?q.max.z-q.min.z:1,Te=q.min.x,Ue=q.min.y,qe=q.isBox3?q.min.z:0;else{const je=Math.pow(2,-$);Se=Math.floor(ft.width*je),ue=Math.floor(ft.height*je),w.isDataArrayTexture?_e=ft.depth:w.isData3DTexture?_e=Math.floor(ft.depth*je):_e=1,Te=0,Ue=0,qe=0}H!==null?(we=H.x,Ye=H.y,wt=H.z):(we=0,Ye=0,wt=0);const ct=se.convert(k.format),qt=se.convert(k.type);let Ee;k.isData3DTexture?(Fe.setTexture3D(k,0),Ee=B.TEXTURE_3D):k.isDataArrayTexture||k.isCompressedArrayTexture?(Fe.setTexture2DArray(k,0),Ee=B.TEXTURE_2D_ARRAY):(Fe.setTexture2D(k,0),Ee=B.TEXTURE_2D),me.activeTexture(B.TEXTURE0),me.pixelStorei(B.UNPACK_FLIP_Y_WEBGL,k.flipY),me.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL,k.premultiplyAlpha),me.pixelStorei(B.UNPACK_ALIGNMENT,k.unpackAlignment);const tn=me.getParameter(B.UNPACK_ROW_LENGTH),et=me.getParameter(B.UNPACK_IMAGE_HEIGHT),es=me.getParameter(B.UNPACK_SKIP_PIXELS),Yt=me.getParameter(B.UNPACK_SKIP_ROWS),go=me.getParameter(B.UNPACK_SKIP_IMAGES);me.pixelStorei(B.UNPACK_ROW_LENGTH,ft.width),me.pixelStorei(B.UNPACK_IMAGE_HEIGHT,ft.height),me.pixelStorei(B.UNPACK_SKIP_PIXELS,Te),me.pixelStorei(B.UNPACK_SKIP_ROWS,Ue),me.pixelStorei(B.UNPACK_SKIP_IMAGES,qe);const Di=w.isDataArrayTexture||w.isData3DTexture,ts=k.isDataArrayTexture||k.isData3DTexture;if(w.isDepthTexture){const je=Ie.get(w),$t=Ie.get(k),In=Ie.get(je.__renderTarget),vt=Ie.get($t.__renderTarget);me.bindFramebuffer(B.READ_FRAMEBUFFER,In.__webglFramebuffer),me.bindFramebuffer(B.DRAW_FRAMEBUFFER,vt.__webglFramebuffer);for(let Gt=0;Gt<_e;Gt++)Di&&(B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,Ie.get(w).__webglTexture,$,qe+Gt),B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,Ie.get(k).__webglTexture,fe,wt+Gt)),B.blitFramebuffer(Te,Ue,Te+Se,Ue+ue,we,Ye,we+Se,Ye+ue,B.DEPTH_BUFFER_BIT,B.NEAREST);me.bindFramebuffer(B.READ_FRAMEBUFFER,null),me.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else if($!==0||w.isRenderTargetTexture||Ie.has(w)){const je=Ie.get(w),$t=Ie.get(k);me.bindFramebuffer(B.READ_FRAMEBUFFER,E),me.bindFramebuffer(B.DRAW_FRAMEBUFFER,N);for(let In=0;In<_e;In++)Di?B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,je.__webglTexture,$,qe+In):B.framebufferTexture2D(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,je.__webglTexture,$),ts?B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,$t.__webglTexture,fe,wt+In):B.framebufferTexture2D(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,$t.__webglTexture,fe),$!==0?B.blitFramebuffer(Te,Ue,Te+Se,Ue+ue,we,Ye,we+Se,Ye+ue,B.COLOR_BUFFER_BIT,B.NEAREST):ts?B.copyTexSubImage3D(Ee,fe,we,Ye,wt+In,Te,Ue,Se,ue):B.copyTexSubImage2D(Ee,fe,we,Ye,Te,Ue,Se,ue);me.bindFramebuffer(B.READ_FRAMEBUFFER,null),me.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else ts?w.isDataTexture||w.isData3DTexture?B.texSubImage3D(Ee,fe,we,Ye,wt,Se,ue,_e,ct,qt,ft.data):k.isCompressedArrayTexture?B.compressedTexSubImage3D(Ee,fe,we,Ye,wt,Se,ue,_e,ct,ft.data):B.texSubImage3D(Ee,fe,we,Ye,wt,Se,ue,_e,ct,qt,ft):w.isDataTexture?B.texSubImage2D(B.TEXTURE_2D,fe,we,Ye,Se,ue,ct,qt,ft.data):w.isCompressedTexture?B.compressedTexSubImage2D(B.TEXTURE_2D,fe,we,Ye,ft.width,ft.height,ct,ft.data):B.texSubImage2D(B.TEXTURE_2D,fe,we,Ye,Se,ue,ct,qt,ft);me.pixelStorei(B.UNPACK_ROW_LENGTH,tn),me.pixelStorei(B.UNPACK_IMAGE_HEIGHT,et),me.pixelStorei(B.UNPACK_SKIP_PIXELS,es),me.pixelStorei(B.UNPACK_SKIP_ROWS,Yt),me.pixelStorei(B.UNPACK_SKIP_IMAGES,go),fe===0&&k.generateMipmaps===!0&&k.mipmapsAutoUpdate===!0&&B.generateMipmap(Ee),me.unbindTexture()},this.initRenderTarget=function(w){Ie.get(w).__webglFramebuffer===void 0&&Fe.setupRenderTarget(w)},this.initTexture=function(w){w.isCubeTexture?Fe.setTextureCube(w,0):w.isData3DTexture?Fe.setTexture3D(w,0):w.isDataArrayTexture||w.isCompressedArrayTexture?Fe.setTexture2DArray(w,0):Fe.setTexture2D(w,0),me.unbindTexture()},this.resetState=function(){O=0,U=0,X=null,me.reset(),ae.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Gn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;const t=this.getContext();t.drawingBufferColorSpace=Ke._getDrawingBufferColorSpace(e),t.unpackColorSpace=Ke._getUnpackColorSpace()}}const Bf={core:1,rim:2.5},zf=n=>n.toFixed(4),DA=`
  uniform int uFogOn;                // 0: nothing on this planet is fogged, misted or changing
  uniform highp sampler2D uFogCells; // cells x ${Ca} RGBA float (model/fog.ts cellRows)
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
`,M0=`
  uniform int uFogOn;      // 0: nothing on this planet is fogged, misted or changing
  uniform vec4 uFogPulse;  // the planet-clear pulse: xyz origin (surface frame), w progress (0: none)
  uniform vec3 uFogTeal;   // [OIII] teal, events only
  // Inverted lightness (art-direction §9's filter rule): the event rim.
  vec3 fogInvL(vec3 c) { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); return clamp(c + (1.0 - mx - mn), 0.0, 1.0); }
  vec3 fog(vec3 p, int b, vec3 c) {
    if (uFogOn == 0 || uFogPulse.w <= 0.0) return c;
    float s = uFogPulse.w;
    float e = (3.14159 * (1.0 - (1.0 - s) * (1.0 - s)) - acos(clamp(dot(p, uFogPulse.xyz), -1.0, 1.0))) / gPx;
    if (e >= 0.0 && e < ${zf(Bf.rim)}) return e < ${zf(Bf.core)} ? uFogTeal : fogInvL(c);
    return c;
  }
`,y0=`
  uniform float uFogSky;
  bool fogSkyOff() { return uFogSky > 0.5 && uFogOn == 0; }
`,S0=`
  ${DA}
  uniform mat4 uFogToSurface; // world → the surface's own frame
  bool fogHidesHaze(vec3 posW) {
    if (uFogOn == 0) return false;
    int i = fogNearest(normalize((uFogToSurface * vec4(posW, 1.0)).xyz));
    return fogTex(i, 0).x > 1.5 || fogTex(i, 1).x > 0.5;
  }
`,NA=`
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
`,jt={lava:{freq:3.2,cut:.25,half:1.5,tip:.55,pool:{scale:.3,share:.3}},ice:{freq:3.8,cut:.23,half:1.2,tip:.55,pool:{scale:.35,share:.27}},lift:{max:.35,from:.44,to:1.67},heroPx:40.8,floorPx:1},xa={freq:1.2,warp:1,drift:.5,layer:[.337,.39,.65]},mn={lush:0,ocean:1,ice:2,desert:3,lava:4,toxic:7},nt=n=>n.toFixed(3),b0=`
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
`,fu=`
  uniform vec3 uLight;
  uniform vec3 uBands;
  int band(vec3 n) {
    float d = dot(n, uLight);
    return d > uBands.z ? 3 : d > uBands.y ? 2 : d > uBands.x ? 1 : 0;
  }
`,hi=`
  uniform vec3 uEye;
  uniform vec4 uDepthTint[4];
  uniform bool uDepthOn;
  uniform vec2 uDepthStretch;
  vec3 depthFade(vec3 c, vec3 posW, float k) {
    if (!uDepthOn) return c;
    float d = distance(posW, uEye);
    float x = log(max(d, 1e-3) / ${nt(Qs.near)}) / log(${nt(Qs.far)} / ${nt(Qs.near)}) * 3.0;
    if (x > 1.0) x = x <= 2.0 + uDepthStretch.y ? 1.0 + (x - 1.0) * uDepthStretch.x : x - uDepthStretch.y;
    x = clamp(x, 0.0, 3.0);
    int i = int(min(floor(x), 2.0));
    vec4 tint = mix(uDepthTint[i], uDepthTint[i + 1], x - float(i));
    return mix(c, tint.rgb, tint.a * k);
  }
`,w0=`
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
`,FA=w0.replace("out vec3 vLocal;",`out vec3 vLocal;
  in vec4 aFog;
  flat out vec4 vFog;`).replace("vLocal = position;",`vLocal = position;
    vFog = aFog;`),UA=`
  ${fu}
  ${hi}
  uniform vec3 uRamp[4];
  in vec3 vNormalW;
  in vec3 vPosW;
  ${NA}
  void main() {
    int b = band(normalize(vNormalW));
    gl_FragColor = vec4(depthFade(moonFog(normalize(vLocal), b, uRamp[b]), vPosW, 1.0), 1.0);
  }
`,xi={cuts:[.27,.5,.72,.9],core:[.1,.2],span:1.4,fade:.15},OA=`
  ${b0}
  ${hi}
  uniform vec3 uDisc[5];
  uniform vec3 uCorona[2];
  uniform vec2 uChurn; // (cos, sin) of the churn angle
  uniform vec2 uSpin;  // (cos, sin) of the disc's turn
  uniform mat4 modelMatrix;
  uniform mat4 projectionMatrix;
  in vec3 vPosW;
  void main() {
    vec3 c = modelMatrix[3].xyz;
    float R = length(modelMatrix[0].xyz) / ${nt(xi.span)};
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
      float m = mu + max(off, -0.26 * smoothstep(${nt(xi.core[0])}, ${nt(xi.core[1])}, r)); // the middle never cools
      col = uDisc[m > ${nt(xi.cuts[3])} ? 4 : m > ${nt(xi.cuts[2])} ? 3 : m > ${nt(xi.cuts[1])} ? 2 : m > ${nt(xi.cuts[0])} ? 1 : 0];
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
      if (r > min(${nt(zn.halo)} + ${nt(zn.lump)} * f + ${nt(zn.grain)} * f2, ${nt(zn.reach)})) discard; // past the halo
      col = r < crown ? uCorona[0] : uCorona[1];
    }
    vec4 clip = projectionMatrix * viewMatrix * vec4(hit, 1.0);
    gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
    gl_FragColor = vec4(depthFade(col, hit, ${nt(xi.fade)}), 1.0);
  }
`,kA=`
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
  const float LAVA_CRACK_FREQ = ${nt(jt.lava.freq)}, LAVA_CRACK_CUT = ${nt(jt.lava.cut)}, LAVA_POOL_SCALE = ${nt(jt.lava.pool.scale)};
  const float LAVA_CRACK_HALF = ${nt(jt.lava.half)}, LAVA_CRACK_TIP = ${nt(jt.lava.tip)};
  const float ICE_CRACK_FREQ = ${nt(jt.ice.freq)}, ICE_CRACK_CUT = ${nt(jt.ice.cut)}, ICE_POOL_SCALE = ${nt(jt.ice.pool.scale)};
  const float ICE_CRACK_HALF = ${nt(jt.ice.half)}, ICE_CRACK_TIP = ${nt(jt.ice.tip)};
  const float CRACK_HERO_PX = ${nt(jt.heroPx)}, CRACK_FLOOR_PX = ${nt(jt.floorPx)};
`,BA=`
  uniform vec2 uLavaTime;
  float fbmL(vec3 p) {
    float s = 0.0, a = 0.5, n = 0.0;
    for (int i = 0; i < 3; i++) { s += a * snoise(p); n += a; p = p * 2.03 + 11.7; a *= 0.5; }
    return s / n * 0.5 + 0.5;
  }
  vec3 fbm3v(vec3 p) { return vec3(snoise(p), snoise(p + vec3(5.2, 1.3, 2.8)), snoise(p + vec3(1.7, 9.2, 4.1))) * 0.5; }
  float lavaFlow(vec3 p) {
    const float D = ${nt(xa.drift)}, W = ${nt(xa.warp)};
    vec3 a = p * ${nt(xa.freq)} + uSeedOff.zxy;
    vec3 q = fbm3v(a + vec3(uLavaTime * D, 0.0));
    vec3 r = fbm3v(a + W * q + vec3(8.3, 2.8, 1.1) + vec3(0.0, uLavaTime.yx * D));
    return fbmL(a + W * r);
  }
`,E0=`
  ${b0}
  ${fu}
  ${hi}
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

  ${kA}
  ${BA}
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
    if (uBiome == ${mn.lush} || uBiome == ${mn.ocean} || uBiome == ${mn.toxic}) {
      // lush / ocean / toxic: sea and land
      float h = fbm(p * 1.6 + uSeedOff) + (fbm(p * 4.1 + uSeedOff.zxy) - 0.5) * 0.22;
      if (h < uSea) c = uA[min(b + (h > uSea - 0.04 ? 1 : 0), 4)];
      else c = uB[min(b + (h > uSea + 0.11 ? 1 : 0), 4)];
      if (uBiome == ${mn.toxic}) {
        if (h >= uSea && worley(p * 6.0 + uSeedOff).x < 0.3) c = uC[min(b + 1, 4)]; // oxidised crusts
        if (h < uSea && ridge(p * 5.0 + uSeedOff) > 0.965) c = uB[4]; // ember veins in the slag seas
      } else {
        float lat = abs(p.y) + (fbm(p * 3.0 + uSeedOff) - 0.5) * 0.25;
        if (lat > 0.9) c = uC[b]; // polar caps
      }
    } else if (uBiome == ${mn.ice}) {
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
    } else if (uBiome == ${mn.desert}) {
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
      const vec3 L = vec3(${xa.layer.map(nt).join(", ")});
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
`,zA=`${E0}
  ${M0}
  void main() {
    vec3 p = normalize(vLocal);
    setScreenScale(p);
    if (uBiome == ${mn.lava}) gLavaV = lavaFlow(p);
    int b = band(normalize(vNormalW));
    vec3 c = surface(p, b);
    bool glow = gGlow;
    vec3 f = fog(p, b, c);
    gl_FragColor = vec4(depthFade(f, vPosW, glow && f == c ? 0.5 : 1.0), 1.0);
  }
`,GA=.1,HA=`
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
`,VA=`${E0}
  ${M0}
  ${y0}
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
`,$A=`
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
`,WA=`
  ${fu}
  ${hi}
  ${S0}
  ${y0}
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
`,XA=`
  ${hi}
  ${S0}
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
`,qA=`
  in float aShade;
  out float vShade;
  void main() {
    vShade = aShade;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    gl_PointSize = 1.0;
  }
`,YA=`
  uniform vec3 uRamp[3];
  in float vShade;
  void main() { gl_FragColor = vec4(uRamp[int(vShade)], 1.0); }
`,Gf="void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",KA=`
  uniform sampler2D uOverlay;
  void main() {
    vec4 c = texelFetch(uOverlay, ivec2(floor(gl_FragCoord.xy)), 0);
    if (c.a < 0.5) discard;
    gl_FragColor = vec4(c.rgb, 1.0);
  }
`,ZA=`
  uniform sampler2D uSource;
  uniform float uScale;
  void main() { gl_FragColor = texelFetch(uSource, ivec2(floor(gl_FragCoord.xy / uScale)), 0); }
`;Ke.enabled=!1;const Hn=n=>new Qe(n),Je=(n,e)=>Array.from({length:e},(t,i)=>Hn(n[Math.min(i,n.length-1)])),_a=new z(-.3,.55,.78).normalize(),Xn={uLight:{value:_a.clone()},uEye:{value:new z},uDepthOn:{value:!0},uDepthStretch:{value:new Be(ju.squeeze,ju.shift)},uDepthTint:{value:xe.world.depth.map(n=>{const e=Hn(n.tint);return new pt(e.r,e.g,e.b,n.strength)})}};function ys(n,e,t={}){return new Xt({vertexShader:w0,fragmentShader:n,uniforms:{...Xn,...e},...t})}const A0=n=>ys(UA,{uRamp:{value:Je(n,4)},uBands:{value:new z(-.15,.35,.7)},uMoonCloud:{value:Je(xe.world.cloud,4)},uMoonMist:{value:Je(xe.fog.mist,4)},uMoonTeal:{value:Je(xe.accent.teal,4)}},{vertexShader:FA});function T0(n,e,t,i){const s=new so(i,n,e);return s.boundingSphere=new ji(new z,t),s}const JA=new We,jA=new ci,Hf=new z,QA=new z;function R0(n,e,t){Hf.setScalar(t),e.forEach((i,s)=>n.setMatrixAt(s,JA.compose(QA.set(i[0],i[1],i[2]),jA,Hf))),n.instanceMatrix.needsUpdate=!0}const Ba={size:8,gap:2},qr=["...RR...","..RCCR..","..RCCR..","...RR...","...MM...","...MM...","...MM...","..MMMM.."],oc=n=>qr.map(e=>[...e].reduce((t,i,s)=>i===n?t|1<<s:t,0)),eT=`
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
`,tT=`
  uniform float uSize;
  uniform int uRim[${qr.length}];
  uniform int uCore[${qr.length}];
  uniform int uMast[${qr.length}];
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
`;class nT{points;geo=new Wt;mat;spots=[];constructor(){this.mat=new Xt({vertexShader:eT,fragmentShader:tT,depthWrite:!1,uniforms:{uView:{value:new Be(Aa(180),180)},uSize:{value:Ba.size},uGap:{value:Ba.gap},uRim:{value:oc("R")},uCore:{value:oc("C")},uMast:{value:oc("M")},uRimColour:{value:Hn(xe.crew.suit[1])},uCoreColour:{value:Hn(xe.crew.glint)},uMastColour:{value:Hn(xe.crew.gear[3])}}}),this.set([]),this.points=new cu(this.geo,this.mat),this.points.frustumCulled=!1,this.points.visible=!1}set(e){this.spots=e,this.geo.setAttribute("position",new ut(new Float32Array(e.length*3),3)),this.geo.setAttribute("aRadius",new ut(new Float32Array(e.length),1))}get count(){return this.spots.length}pose(e,t,i,s){if(this.points.visible=this.spots.length>0,!this.points.visible)return;const r=this.geo.getAttribute("position"),o=this.geo.getAttribute("aRadius");this.spots.forEach((a,l)=>{const c=Sp(e,a,t);r.setXYZ(l,c.centre[0]-s[0],c.centre[1]-s[1],c.centre[2]-s[2]),o.setX(l,c.radius)}),r.needsUpdate=!0,o.needsUpdate=!0,this.mat.uniforms.uView.value.set(Aa(i),i)}dispose(){this.geo.dispose(),this.mat.dispose()}}const Ge=xe.world,Nr=6,Vf=2*Nr+1,ac=(()=>{const n=[-.55,.6,.58],e=Math.hypot(...n);return n.map(t=>t/e)})(),Ma=(n,e,t)=>((n*7+e*13+t*5^n*e)&7)<3;function yi(n){const e=[];for(let t=0;t<Vf;t++){let i="";for(let s=0;s<Vf;s++){const r=(s-Nr)/(Nr+.5),o=(Nr-t)/(Nr+.5),a=r*r+o*o;if(a>1){i+=".";continue}const l=r*ac[0]+o*ac[1]+Math.sqrt(1-a)*ac[2];i+=n(s,t,l>.62?2:l>.12?1:0)??"."}e.push(i)}return e}const _i=n=>e=>n[e],ya=(n,e,t)=>Ma(e,t,1)?_i("def")(n):_i("abc")(n),Sa={a:Ge.ocean[0],b:Ge.ocean[2],c:Ge.ocean[3],d:Ge.land[1],e:Ge.land[2],f:Ge.land[3]},cs={lava:{rows:yi((n,e,t)=>(n+2*e)%6===0||(2*n-e+30)%9===0?t===2?"g":"h":_i("abc")(t)),colours:{a:Ge.crust[1],b:Ge.crust[3],c:Ge.crust[4],g:Ge.glow[2],h:Ge.glow[1]}},toxic:{rows:yi((n,e,t)=>Ma(n,e,3)?_i("def")(t):_i("abc")(t)),colours:{a:Ge.toxic[0],b:Ge.toxic[2],c:Ge.toxic[4],d:Ge.sludge[1],e:Ge.sludge[3],f:Ge.sludge[4]}},ash:{rows:yi((n,e,t)=>(n-7)**2+(e-7)**2<=2||(n-3)**2+(e-8)**2<=1?"d":_i("abc")(t)),colours:{a:Ge.sand[0],b:Ge.sand[2],c:Ge.sand[3],d:Ge.sand[1]}},lush:{rows:yi((n,e,t)=>ya(t,n,e)),colours:Sa},ocean:{rows:yi((n,e,t)=>Ma(n,e,5)&&Ma(e,n,2)?_i("def")(t):_i("abc")(t)),colours:{a:Ge.water[0],b:Ge.water[2],c:Ge.water[3],d:Ge.land[1],e:Ge.land[2],f:Ge.land[3]}},ice:{rows:yi((n,e,t)=>(n+e)%5===0?"d":_i("abc")(t)),colours:{a:Ge.ice[0],b:Ge.ice[2],c:Ge.ice[4],d:Ge.crevasse[1]}}},lc={fogged:{rows:yi((n,e,t)=>(n-4)**2+(e-4)**2<=6||(n-8)**2+(e-7)**2<=5||(n-4)**2+(e-10)**2<=3?t===0?"w":"v":ya(t,n,e)),colours:{...Sa,v:Ge.cloud[1],w:Ge.cloud[0]}},misted:{rows:yi((n,e,t)=>(n*3+e*5)%11===0&&t>0?"v":ya(t,n,e)),colours:{...Sa,v:Ge.cloud[3]}},clear:{rows:yi((n,e,t)=>ya(t,n,e)),colours:Sa}},hs={drone:{rows:[".....ss.....","...ssttss...","..sddddddss.",".sdveevvedss",".sdvvvvvvdss","..sddddddss.","...ssssss...","....s..s....","...m....m..."],colours:{s:xe.drone.claude.shell[1],t:xe.drone.claude.shell[3],d:xe.drone.claude.shell[2],v:xe.crew.visor[0],e:xe.accent.teal[3],m:xe.drone.claude.smoke[0]}},ship:{rows:["....hhhh....","..hhsssshh..",".hsswsswsssh",".hsswsswsssh","hssssssssssh","tttttttttttt",".mmmmmmmmmm.","..m..ff..m..",".....ff....."],colours:{h:xe.ship.hull.shell[1],s:xe.ship.hull.shell[2],w:xe.ship.hull.interior[0],t:xe.ship.hull.trim[2],m:xe.ship.hull.metal[2],f:xe.ship.hull.flame[2]}},cochange:{rows:["oo..........","oo..........","..rrHT......","..rrHTrr....","......rrrr..","........rroo","..........oo"],colours:{o:Ge.stars[1],r:Ge.stars[0],H:Ge.stars[2],T:Ge.stars[1]}},flag:{rows:[".dd.....rrr.","dddd...r...r","ddddlllr...r","dddd...r...r",".dd.....rrr."],colours:{d:xe.accent.teal[2],l:xe.accent.teal[2],r:xe.accent.teal[3]}},beacon:{rows:qr,colours:{R:xe.crew.suit[1],C:xe.crew.glint,M:xe.crew.gear[3]}},moon:{rows:["..aab..",".abbcc.","abbccc.","abbbcc.",".aabb.."],colours:{a:Ge.moonBody[0],b:Ge.moonBody[1],c:Ge.moonBody[2]}},debris:{rows:[".....rr.....","....rGGr....","rrrrrGGrrrrr","rdmdrGmrdmdl","rdmdrmmrdmdr","rrrrrmmrrrrr","....rrrr...."],colours:{r:xe.debris.outline.bright,G:xe.debris.metal[3],m:xe.debris.metal[2],d:xe.debris.metal[0],l:xe.debris.light}}};function iT(n,e,t){const i=Math.max(1,Math.round(e*t)),s=Math.max(...n.rows.map(a=>a.length)),r=document.createElement("canvas");r.width=s*i,r.height=n.rows.length*i,r.style.width=`${r.width/t}px`,r.style.height=`${r.height/t}px`,r.className="icon",r.setAttribute("aria-hidden","true");const o=r.getContext("2d");return o&&n.rows.forEach((a,l)=>[...a].forEach((c,h)=>{const u=n.colours[c];u!==void 0&&(o.fillStyle=u,o.fillRect(h*i,l*i,i,i))})),r}const C0=()=>devicePixelRatio||1;function sT(n,e=C0()){const t=n.dataset.text;if(!t)return;const i=Math.max(1,Math.round(Number(n.dataset.px??2)*e));if(!n.querySelector(":scope > .sr")){const r=document.createElement("span");r.className="sr",r.textContent=n.textContent,n.replaceChildren(r)}n.querySelector(":scope > canvas.bitmap")?.remove();const s=co(t,i,e,n.classList.contains("accent")?ht.accent:ht.ink);s.classList.add("bitmap"),n.prepend(s)}function bh(n=document){for(const e of n.querySelectorAll(".bitmap-host"))sT(e)}function rT(){const n=Oe("demo-title"),e=Oe("demo-play");return e.focus({preventScroll:!0}),new Promise(t=>{e.addEventListener("click",()=>{n.hidden=!0,t()},{once:!0})})}const oT=[{title:"planets",icons:[{icon:cs.lush},{icon:hs.moon}],text:"The star is the repository. Each top-level folder is a planet and each file a settlement on it; bigger planets hold more code. Moons are test files."},{title:"health, worst to best",icons:[{icon:cs.lava,caption:"lava"},{icon:cs.toxic,caption:"toxic"},{icon:cs.ash,caption:"desert"},{icon:cs.lush,caption:"lush"},{icon:cs.ocean,caption:"ocean"},{icon:cs.ice,caption:"ice"}],text:"A planet's look is its code health, from how many debt markers (TODO, FIXME, HACK, XXX) it has per 1,000 lines. Lush, ocean and ice all mean healthy."},{title:"fog of war",icons:[{icon:lc.fogged,caption:"unseen"},{icon:lc.misted,caption:"read"},{icon:lc.clear,caption:"clear"}],text:"Cloud covers code an agent, a teammate or an unknown author changed that you haven't reviewed. Read a file's diff in the review panel and its cloud thins to mist. Clear means understood."},{title:"drones",icons:[{icon:hs.drone}],text:"Each drone is one AI agent session, circling the planet that holds most of the files it edited. Click one to see the files it edited and when."},{title:"the crew",icons:[{icon:hs.ship}],text:"The people who committed lately ride in the ship; the captain in the gold cap is you. Click a porthole to see what they touched."},{title:"co-change",icons:[{icon:hs.cochange},{icon:hs.flag}],text:"Focus a planet to see starlight lines to files that usually change with it. A teal flag marks a file whose usual partner changed lately without it."},{title:"debris",icons:[{icon:hs.debris}],text:"Stale work drifts round the planet it touches as satellite junk: an abandoned branch, a merged branch never deleted, an agent's orphaned branch, each its own shape. Older pieces weather, then break apart. Click one for its branch, age and the command to clean it up, which you run yourself."},{title:"beacons",icons:[{icon:hs.beacon}],text:"A note from the captain's log, left on a file when you chart it."}],aT="Click a planet or press [ ] to focus one · drag to look · W A S D to fly · R F up and down · wheel to zoom · H for home · Esc for free flight · the files button opens the directory view.";class lT{root=Oe("demo-legend");toggle=Oe("demo-legend-toggle");built=0;release=()=>{};constructor(){this.toggle.addEventListener("click",()=>this.root.hidden?this.open():this.close()),this.root.addEventListener("keydown",e=>{e.key==="Escape"&&(e.preventDefault(),e.stopPropagation(),this.close())})}get isOpen(){return!this.root.hidden}open(){this.build(),this.root.hidden=!1,this.toggle.setAttribute("aria-expanded","true"),this.root.querySelector('[data-key="close"]')?.focus({preventScroll:!0})}close(){this.root.hidden||(this.root.hidden=!0,this.toggle.setAttribute("aria-expanded","false"),this.release())}rescale(){if(this.built===0)return;const e=document.activeElement,t=e instanceof HTMLElement&&this.root.contains(e)?e.dataset.key??"":null;this.built=0,this.build(),t!==null&&(this.root.querySelector(`[data-key="${CSS.escape(t)}"]`)??this.root).focus({preventScroll:!0})}build(){const e=C0();if(this.built===e)return;this.built=e;const t=document.createElement("div");t.className="top";const i=document.createElement("h2");i.id="demo-legend-title",i.className="bitmap-host",i.dataset.text="how to read the map",i.dataset.px="2",i.textContent="How to read the map";const s=document.createElement("button");s.type="button",s.className="bitmap-host",s.dataset.text="close",s.dataset.px="2",s.dataset.key="close",s.textContent="Close the legend",s.addEventListener("click",()=>this.close()),t.append(i,s);const r=document.createElement("dl");for(const a of oT){const l=document.createElement("dt"),c=document.createElement("div");c.className="pics";for(const{icon:f,caption:p}of a.icons){const _=document.createElement("span");if(_.className="pic",_.append(iT(f,2,e)),p){const m=document.createElement("span");m.className="cap",m.textContent=p,_.append(m)}c.append(_)}const h=document.createElement("span");h.className="bitmap-host name",h.dataset.text=a.title,h.dataset.px="2",h.textContent=a.title,l.append(h,c);const u=document.createElement("dd");u.textContent=a.text;const d=document.createElement("div");d.className="entry",d.append(l,u),r.append(d)}const o=document.createElement("p");o.className="how",o.textContent=aT,this.root.replaceChildren(t,r,o),bh(this.root)}}function cT(){Oe("demo-badge").hidden=!1}function $f(n,e,t,i,s,r,o){const a=f=>{const p=Vt(n,f.centre);return p?{depth:p.depth,x:(p.x+1)/2*i,y:(1-p.y)/2*s,r:Pn(f.radius,p.depth,bt(n))*(s/2)}:null},l=e.map(a),c=[...l,...t.map(f=>f.flat?null:a(f))],h=t.flatMap(f=>{const p=f.flat?Vt(n,f.centre):null;return p?[{o:f,depth:p.depth}]:[]}),u=(f,p)=>({x:f/i*2-1,y:1-p/s*2}),d=[];return l.forEach((f,p)=>{if(!f||f.x<-f.r||f.x>i+f.r||f.y<-f.r||f.y>s+f.r)return;const _=f.y+f.r+r,m=(M,T)=>M!==null&&T!==p&&M.depth<f.depth&&(Math.hypot(M.x-f.x,M.y-f.y)<M.r||Math.hypot(M.x-f.x,M.y-_)<M.r),g=M=>M.depth<f.depth&&(bc(n,u(f.x,f.y),M.o)<1/0||bc(n,u(f.x,_),M.o)<1/0);!c.some(m)&&!h.some(g)&&d.push({i:p,x:f.x,y:_,depth:f.depth})}),d.sort((f,p)=>f.depth-p.depth||f.i-p.i),d.slice(0,Math.max(0,o)).map(({i:f,x:p,y:_})=>({i:f,x:p,y:_}))}const hT=(n,e)=>Math.max(0,Math.min(n.x+n.w,e.x+e.w)-Math.max(n.x,e.x))*Math.max(0,Math.min(n.y+n.h,e.y+e.h)-Math.max(n.y,e.y));function uT(n,e,t,i,s){const r=(c,h,u)=>Math.max(0,Math.min(c,u-h)),o=[n.x,...e.flatMap(c=>[c.x-s-n.w,c.x+c.w+s])].map(c=>r(c,n.w,t)),a=[n.y,...e.flatMap(c=>[c.y-s-n.h,c.y+c.h+s])].map(c=>r(c,n.h,i));let l={dx:0,dy:0,covered:1/0,moved:1/0};for(const c of o)for(const h of a){const u=e.reduce((f,p)=>f+hT({...n,x:c,y:h},p),0),d=Math.hypot(c-n.x,h-n.y);(u<l.covered||u===l.covered&&d<l.moved)&&(l={dx:c-n.x,dy:h-n.y,covered:u,moved:d})}return{dx:l.dx,dy:l.dy}}const dT={cap:5},Wf=[150,300,500],fT=n=>n>=Wf[2]?2:n>=Wf[1]?1:0,pT=4,P0=(n,e)=>e.strengthMilli-n.strengthMilli||(n.file.fileId<e.file.fileId?-1:n.file.fileId>e.file.fileId?1:0);function Xf(n,e){const t=new Map;e.planets.forEach((c,h)=>{for(const u of c.surface.settlements)t.set(u.fileId,{spot:{body:h,moon:null},testOf:null});c.moons.forEach((u,d)=>t.set(u.fileId,{spot:{body:h,moon:d},testOf:u.testOf}))});for(const c of e.star.moonlets)t.set(c.fileId,{spot:{body:-1,moon:null},testOf:null});const i=new Map(e.planets.map((c,h)=>[c.dirId,h])),s=new Map;for(const c of n.files){const h=t.get(c.fileId),u=c.home==="star"?-1:i.get(c.home),d=h?.spot??(u===void 0?null:{body:u,moon:null});s.set(c.fileId,{fileId:c.fileId,path:c.path,spot:d,testOf:h?.testOf??null})}const r=new Map,o=(c,h,u)=>{const d=s.get(h),f=r.get(c);f?f.push({file:d,strengthMilli:u}):r.set(c,[{file:d,strengthMilli:u}])};for(const c of n.links)o(c.a,c.b,c.strengthMilli),o(c.b,c.a,c.strengthMilli);for(const c of r.values())c.sort(P0);const a=[];let l=0;for(const c of n.flags){const h=s.get(c.fileId),u=s.get(c.with);if(!h.spot){l++;continue}a.push({file:h,with:u,strengthMilli:c.strengthMilli,test:h.spot.moon!==null&&h.testOf===u.fileId})}return{files:s,partners:r,flags:a,unplacedFlags:l}}function mT(n,e,t){return e!==null?{planet:e,file:t}:t!==null&&n?.files.get(t)?.spot?.body===-1?{planet:-1,file:t}:null}const qf=()=>({lines:[],named:[],tests:[],byFile:!1});function L0(n,e){if(!n||!e)return qf();const t=e.planet,i=qf(),s=new Set,r=new Map,o=(l,c)=>{const h=l.spot.body,u=r.get(h);u?u.files.push(l):r.set(h,{body:h,strengthMilli:c,step:fT(c),files:[l]})},a=e.file===null?null:n.files.get(e.file);if(a&&a.spot?.body===t){for(const{file:l,strengthMilli:c}of(n.partners.get(a.fileId)??[]).slice(0,dT.cap))!l.spot||l.spot.body===t&&l.spot.moon===null?i.named.push(l):l.spot.body===t?s.add(l):o(l,c);i.lines=[...r.values()],i.byFile=!0}else{const l=[];for(const c of n.files.values())if(c.spot?.body===t)for(const{file:h,strengthMilli:u}of n.partners.get(c.fileId)??[])h.spot&&(h.spot.body!==t?l.push({g:h,strengthMilli:u}):h.spot.moon!==null&&c.spot.moon===null&&s.add(h));l.sort((c,h)=>P0({file:c.g,strengthMilli:c.strengthMilli},{file:h.g,strengthMilli:h.strengthMilli}));for(const{g:c,strengthMilli:h}of l)r.get(c.spot.body)?.files.includes(c)||o(c,h);i.lines=[...r.values()].sort((c,h)=>h.strengthMilli-c.strengthMilli||c.body-h.body).slice(0,pT)}return i.tests=[...s].sort((l,c)=>l.fileId<c.fileId?-1:1),i}const gT=(n,e)=>!!e&&(e.planet===n.file.spot?.body||e.planet===n.with.spot?.body||e.file===n.file.fileId||e.file===n.with.fileId),wh=n=>n.test?[n.with.path,"tests usually change with this"]:[n.file.path,`usually changes with ${n.with.path}`],na=n=>n.split("/").slice(-2).join("/"),vT=["weak","mid","strong"];function xT(n,e,t,i=0){if(!n)return[];const s=c=>c<0?"the star":e.planets[c]?.path??"a planet",r=[],o=L0(n,t),a=[...o.lines.map(c=>`${o.byFile?c.files.map(h=>h.path).join(", "):s(c.body)} (${vT[c.step]})`),...o.named.map(c=>c.path),...o.tests.length?["its tests"]:[]];a.length&&r.push(`usually changes with ${a.join(", ")}`);for(const c of n.flags)r.push(`missing pair: ${wh(c).join(": ")}`);const l=n.unplacedFlags;return l>0&&r.push(`${l} missing ${l===1?"pair":"pairs"} not drawn`),i>0&&r.push(`${i} missing ${i===1?"pair":"pairs"} charted`),r}function _T(n,e){const t=Ei(e,qi.starChurn),i=Math.cos(t),s=Math.sin(t),r=hd(n[0]*1.7,n[1]*1.7+i*.55,s*.55),o=hd(n[0]*4.2+s*.35,n[1]*4.2+i*.35,3);return Math.min(zn.halo+zn.lump*r+zn.grain*o,zn.reach)}const I0=(n,e)=>[{centre:[0,0,0],radius:n},{centre:[0,0,0],radius:n*zn.reach,flat:!0,edge:t=>n*_T(t,e)}];function MT(n,e=1){const t=[];if(n.length===0)return t;t.push({x:n[0].x,y:n[0].y,s:0});let i=0,s=e;for(let r=1;r<n.length;r++){const o=n[r-1],a=n[r],l=Math.hypot(a.x-o.x,a.y-o.y);for(;l>0&&s<=i+l;){const c=(s-i)/l;t.push({x:o.x+(a.x-o.x)*c,y:o.y+(a.y-o.y)*c,s}),s+=e}i+=l}return t}const D0=(n,e,t)=>[Math.round(n-t/2),Math.round(e-t/2)];function yT(n,e,t,i,s,r){const[o,a]=D0(i,s,r);if(o<0||a<0||o+r>e||a+r>t)return!1;for(let l=0;l<r;l++)for(let c=0;c<r;c++)if(n[(a+l)*e+o+c])return!1;return!0}function N0(n,e,t,i,s,r,o,a){if(!yT(e,t,i,s,r,o))return!1;const[l,c]=D0(s,r,o);for(let h=0;h<o;h++)n.fill(a,(c+h)*t+l,(c+h)*t+l+o);return!0}function ST(n,e,t,i=1.5){const s=(a,l)=>!l||Math.hypot(a.x-l.x,a.y-l.y)>l.r+i;let r=null,o=0;for(const a of n)s(a,e)&&s(a,t)&&(r??=a.s,o=a.s);return r===null||o-r<2?null:[r,o]}const bT=n=>1-(1-n)**3,Yf={dur:.7,stagger:.1};function wT(n,e,t=!1){if(t)return n>=0?1:0;const i=(n-e*Yf.stagger)/Yf.dur;return i<=0?0:i>=1?1:bT(i)}function ET(n,e,t,i,s,r,o,a,l=1){if(!r||l<=0)return 0;const[c,h]=r,u=c+l*(h-c);let d=0;for(const f of s)f.s<c||f.s>u||N0(n,e,t,i,f.x,f.y,o,a)&&d++;return d}function AT(n,e,t,i,s,r,o,a=1){if(!r||a<=0)return 0;const[l,c]=r,h=c-l,u=l+a*h;let d=0;for(let f=0;f<o.n;f++){const p=l+((o.u+f/o.n)%1+1)%1*h;for(const _ of s)_.s>p||_.s<=p-o.len||_.s<l||_.s>u||N0(n,e,t,i,_.x,_.y,o.w,p-_.s<o.headLen?o.head:o.tail)&&d++}return d}function TT(n,e,t,i){const s=new Set(i),r=new Uint8Array(e*t);for(let o=0;o<e*t;o++)r[o]=s.has(n[4*o]<<16|n[4*o+1]<<8|n[4*o+2])?0:1;return r}const RT=n=>parseInt(n.slice(1),16);function CT(n,e,t,i=1){const s=new Uint8Array(e*t);for(let r=0;r<t;r++)for(let o=0;o<e;o++)if(n[r*e+o])for(let a=Math.max(0,r-i);a<=Math.min(t-1,r+i);a++)s.fill(1,a*e+Math.max(0,o-i),a*e+Math.min(e-1,o+i)+1);return s}function ia(n,e,t,i,s=1){const r=Math.max(0,Math.floor(i.x)-s),o=Math.max(0,Math.floor(i.y)-s),a=Math.min(e,Math.ceil(i.x+i.w)+s),l=Math.min(t,Math.ceil(i.y+i.h)+s);for(let c=o;c<l;c++)a>r&&n.fill(1,c*e+r,c*e+a)}function cc(n,e,t,i,s,r,o){i.forEach((a,l)=>[...a].forEach((c,h)=>{const u=s+h,d=r+l;c!=="."&&u>=0&&d>=0&&u<e&&d<t&&(n[d*e+u]=o[c])}))}function PT(n,e,t,i,s,r){const o=e.x-n.x,a=e.y-n.y;let l=0,c=1;const h=[[-o,n.x-t],[o,s-n.x],[-a,n.y-i],[a,r-n.y]];for(const[u,d]of h){if(u===0){if(d<0)return null;continue}const f=d/u;if(u<0){if(f>c)return null;f>l&&(l=f)}else{if(f<l)return null;f<c&&(c=f)}}return[{x:n.x+l*o,y:n.y+l*a},{x:n.x+c*o,y:n.y+c*a}]}const vs={rail:1,tail:2,head:3,flagDot:4,flagRing:5},[LT,IT,DT]=xe.world.stars,NT=[null,LT,IT,DT,xe.accent.teal[2],xe.accent.teal[3]],FT=[xe.world.space,...xe.world.stars].map(RT),Xs={w:2,len:6,headLen:2,seconds:3,stagger:.17},UT=[1,2,3],Eh=[".......RRRR.",".##...RRRRRR","######RR..RR","######RR..RR",".##...RRRRRR",".......RRRR."],OT={"#":vs.flagDot,R:vs.flagRing},hc=2,Ah=["R","R"],F0={right:["A...","AA..","AAA.","AAAA","AAA.","AA..","A..."],left:["...A","..AA",".AAA","AAAA",".AAA","..AA","...A"],top:["...A...","..AAA..",".AAAAA.","AAAAAAA"],bottom:["AAAAAAA",".AAAAA.","..AAA..","...A..."]},kT={A:vs.tail},Bi=2,BT=3,uc=(n,e,t)=>e<0?[0,0,0]:si(n.planets[e],t),zT=(n,e)=>e<0?n.star.radius:n.planets[e].radius;function Th(n,e,t,i){const s=Vt(n,e);return s&&{x:(s.x+1)/2*t,y:(1-s.y)/2*i,depth:s.depth}}function dc(n,e,t,i,s){const r=Th(n,e,i,s);return r&&{...r,r:Pn(t,r.depth,bt(n))*(s/2)}}function GT(n,e,t,i){const s=n.planets.map(a=>({centre:si(a,t),radius:a.radius}));if(i>=0){const a=Vt(e,s[i].centre);return!a||er(e,a,s,I0(n.star.radius,t),0)!==i}const r=Vt(e,[0,0,0]);if(!r)return!0;const o=er(e,r,s,[],0);return o!==null&&(Vt(e,s[o].centre)?.depth??1/0)<r.depth}const fc=(n,e,t)=>n.x+n.r<0||n.x-n.r>e||n.y+n.r<0||n.y-n.r>t;function HT(n,e,t,i,s){const r=Th(n,t,i,s);if(r)return r;const o=Pi(n.yaw,n.pitch).fwd,a=Ji(n),l=Qt(ln(e,a),o),c=Qt(ln(t,a),o);if(l<=4*rr||l===c)return null;const h=(l-4*rr)/(l-c);return Th(n,en(e,[(t[0]-e[0])*h,(t[1]-e[1])*h,(t[2]-e[2])*h]),i,s)}function VT(n,e,t){return[...[[n.x,"left"],[e-n.x,"right"],[n.y,"top"],[t-n.y,"bottom"]]].sort((s,r)=>s[0]-r[0])[0][1]}function $T(n,e,t,i){const s=F0[e],r=s[0].length,o=s.length,a=c=>Math.min(Math.max(Math.round(c),Bi),t-Bi-r),l=c=>Math.min(Math.max(Math.round(c),Bi),i-Bi-o);return e==="left"?{x:Bi,y:l(n.y-o/2),w:r,h:o}:e==="right"?{x:t-Bi-r,y:l(n.y-o/2),w:r,h:o}:e==="top"?{x:a(n.x-r/2),y:Bi,w:r,h:o}:{x:a(n.x-r/2),y:i-Bi-o,w:r,h:o}}function WT(n){const{model:e,index:t,focus:i,frame:s,pose:r,W:o,H:a}=n,l={focus:i,lines:[],arrows:[],flags:[],ticks:[],named:[],tests:!1,byFile:!1};if(!t)return l;const c=A=>dc(r,uc(e,A,s),zT(e,A),o,a),h=A=>{const S=e.planets[A.spot.body],v=si(S,s),x=dc(r,en(v,Ga(S.moons[A.spot.moon],s)),oo,o,a),C=dc(r,v,S.radius,o,a);return!x||C&&x.depth>C.depth&&Math.hypot(x.x-C.x,x.y-C.y)<C.r?null:x},u=A=>{const S=h(A);S&&!fc(S,o,a)&&l.ticks.push({x:Math.round(S.x),y:Math.round(S.y-S.r)-1-Ah.length})},d=L0(t,i);l.named=d.named,l.tests=d.tests.length>0,l.byFile=d.byFile;for(const A of d.tests)u(A);const f=i?c(i.planet):null;if(i&&f){const A=uc(e,i.planet,s);d.lines.forEach((S,v)=>{const x=c(S.body),C=HT(r,A,uc(e,S.body,s),o,a);if(!C)return;const R=PT(f,C,0,0,o,a),L=!x||fc(x,o,a);if(R){const I=MT(R,1);l.lines.push({body:S.body,rank:v,step:S.step,strengthMilli:S.strengthMilli,files:S.files,samples:I,span:ST(I,f,x)})}if(L){const I=R?R[1]:C,D=VT(I,o,a);l.arrows.push({body:S.body,files:S.files,edge:D,box:$T(I,D,o,a)})}})}const p=(A,S)=>S.strengthMilli-A.strengthMilli||(A.file.fileId<S.file.fileId?-1:1),_=new Map;for(const A of t.flags){const S=A.file.spot.body;_.set(S,[..._.get(S)??[],A]),A.file.spot.moon!==null&&u(A.file)}const m=t.flags.filter(A=>gT(A,i)).sort(p),g=new Set(m.slice(0,BT)),M=m[g.size-1],T=Eh[0].length,y=Eh.length;for(const[A,S]of[..._].sort((v,x)=>v[0]-x[0])){const v=c(A);if(!v||fc(v,o,a)||GT(e,r,s,A))continue;const x=[...S].sort(p),C=x.filter(I=>g.has(I)).flatMap(wh);M&&x.includes(M)&&m.length>g.size&&C.push(`+${m.length-g.size} more`);const R=v.x+v.r+hc+T+2+Math.max(...x.flatMap(wh).map(n.textW))+1<=o,L={x:Math.round(R?v.x+v.r+hc:v.x-v.r-hc-T),y:Math.round(v.y-y/2),w:T,h:y};l.flags.push({body:A,flags:x,box:L,right:R,text:C,show:C.length>0})}return l}const XT=n=>n.lines.length>0||n.arrows.length>0||n.flags.length>0||n.ticks.length>0;function qT(n,e){if(!XT(n))return null;const{W:t,H:i}=e,s=new Uint8Array(t*i);if(n.lines.length>0){const r=CT(TT(e.pixels(),t,i,FT),t,i,1);for(const c of e.labels)ia(r,t,i,c,1);for(const c of n.flags)ia(r,t,i,c.box,1);for(const c of n.arrows)ia(r,t,i,c.box,1);for(const c of n.ticks)ia(r,t,i,{x:c.x,y:c.y,w:1,h:Ah.length},1);const o=[...n.lines].sort((c,h)=>c.strengthMilli-h.strengthMilli||h.rank-c.rank),a=new Map(o.map(c=>[c,wT(e.since,c.rank,e.reduced)]));for(const c of o)ET(s,r,t,i,c.samples,c.span,Xs.w,vs.rail,a.get(c));const l=Ln(e.frame)*(Ci/Xs.seconds);for(const c of o)AT(s,r,t,i,c.samples,c.span,{w:Xs.w,n:UT[c.step],u:l+c.rank*Xs.stagger,len:Xs.len,headLen:Xs.headLen,head:vs.head,tail:vs.tail},a.get(c))}for(const r of n.flags)cc(s,t,i,Eh,r.box.x,r.box.y,OT);for(const r of n.arrows)cc(s,t,i,F0[r.edge],r.box.x,r.box.y,kT);for(const r of n.ticks)cc(s,t,i,Ah,r.x,r.y,{R:vs.flagRing});return s}class YT{constructor(e){this.canvas=e,this.renderer=new IA({canvas:e,antialias:!1,alpha:!1,depth:!0,stencil:!1,powerPreference:"default"}),this.renderer.setPixelRatio(1),this.renderer.outputColorSpace=to,this.renderer.info.autoReset=!1,this.renderer.debug.checkShaderErrors=!0,this.renderer.debug.onShaderError=(s,r,o,a)=>{const l=[s.getProgramInfoLog(r),s.getShaderInfoLog(o),s.getShaderInfoLog(a)].filter(Boolean).join(" ").trim();this.shaderErrors.push(l.slice(0,300)||"a shader program failed to link")},this.renderer.setClearColor(Hn(xe.world.space),1),this.target=this.makeTarget(this.width,this.height),this.blit=new Xt({vertexShader:Gf,fragmentShader:ZA,depthTest:!1,depthWrite:!1,uniforms:{uSource:{value:this.target.texture},uScale:{value:1}}});const t=new Ut(new uo(2,2),this.blit);t.frustumCulled=!1,this.blitScene.add(t),this.overlayMat=new Xt({vertexShader:Gf,fragmentShader:KA,depthTest:!1,depthWrite:!1,uniforms:{uOverlay:{value:null}}});const i=new Ut(t.geometry,this.overlayMat);i.frustumCulled=!1,this.overlayScene.add(i)}canvas;renderer;target;blitScene=new _h;blitCamera=new l0(-1,1,1,-1,0,1);blit;width=Aa(ri.default);height=ri.default;scale=1;shaderErrors=[];overlayScene=new _h;overlayMat;overlayTex=null;makeTarget(e,t){return new Wn(e,t,{minFilter:_t,magFilter:_t,generateMipmaps:!1,depthBuffer:!0,stencilBuffer:!1,samples:0})}resize(e,t,i,s){const r=Vp(e),o=Aa(r);(o!==this.width||r!==this.height)&&(this.target.dispose(),this.target=this.makeTarget(o,r),this.blit.uniforms.uSource.value=this.target.texture,this.width=o,this.height=r),this.scale=Yv(o,r,t,i),this.blit.uniforms.uScale.value=this.scale,this.renderer.setSize(o*this.scale,r*this.scale,!1),this.canvas.style.width=`${o*this.scale/s}px`,this.canvas.style.height=`${r*this.scale/s}px`}render(e,t,i){t.aspect=this.width/this.height,t.updateProjectionMatrix();const s=this.renderer;s.info.reset(),s.setRenderTarget(this.target),s.render(e,t);const r=i?.(()=>this.readTarget())??null;return r&&this.drawOverlay(r),s.setRenderTarget(null),s.render(this.blitScene,this.blitCamera),{drawCalls:s.info.render.calls,triangles:s.info.render.triangles,width:this.width,height:this.height}}takeShaderErrors(){const e=this.shaderErrors;return this.shaderErrors=[],e}readTarget(){const{width:e,height:t}=this,i=new Uint8Array(e*t*4);this.renderer.readRenderTargetPixels(this.target,0,0,e,t,i);const s=new Uint8Array(e*t*4);for(let r=0;r<t;r++)s.set(i.subarray((t-1-r)*e*4,(t-r)*e*4),r*e*4);return s}drawOverlay(e){const{width:t,height:i}=this;(!this.overlayTex||this.overlayTex.image.width!==t||this.overlayTex.image.height!==i)&&(this.overlayTex?.dispose(),this.overlayTex=new Ya(new Uint8Array(t*i*4),t,i,Cn,vn),this.overlayTex.minFilter=_t,this.overlayTex.magFilter=_t,this.overlayTex.generateMipmaps=!1,this.overlayMat.uniforms.uOverlay.value=this.overlayTex);const s=this.overlayTex.image.data;for(let o=0;o<i;o++)s.set(e.subarray(o*t*4,(o+1)*t*4),(i-1-o)*t*4);this.overlayTex.needsUpdate=!0;const r=this.renderer;r.autoClear=!1;try{r.render(this.overlayScene,this.blitCamera)}finally{r.autoClear=!0}}compileOverlay(){this.renderer.compile(this.overlayScene,this.blitCamera)}pixels(){const{width:e,height:t}=this,i=new Uint8Array(e*t*4);this.renderer.readRenderTargetPixels(this.target,0,0,e,t,i);const s=new Array(e*t*4);for(let r=0;r<t;r++){const o=(t-1-r)*e*4;for(let a=0;a<e*4;a++)s[r*e*4+a]=i[o+a]}return{width:e,height:t,rgba:s}}dispose(){this.target.dispose(),this.blit.dispose(),this.overlayMat.dispose(),this.overlayTex?.dispose(),this.renderer.dispose()}}const wi=16,sr=6,xs=4,ds=[-.6,-.62,-.6],fs=[.6,.46,.6],pu=`
  out vec3 vPosW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`,KT=`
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
  uniform int uSkirtN; uniform vec3 uSkA[${xs}], uSkB[${xs}]; uniform float uSkR;
  uniform int uPuffN; uniform vec3 uPuffC[${wi}]; uniform float uPuffR[${wi}], uPuffA[${wi}];
  uniform int uSparkN; uniform vec3 uSparkC[${sr}]; uniform float uSparkS[${sr}];
  uniform int uEyes; uniform float uBlink;
  in vec3 vPosW;

  const vec3 BMIN = vec3(${ds.join(", ")});
  const vec3 BMAX = vec3(${fs.join(", ")});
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
    for (int i = 0; i < ${xs}; i++) { if (i >= uSkirtN) break; d = smin(d, dLeg(p, i), K); }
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
    for (int i = 0; i < ${wi}; i++) {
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
    for (int i = 0; i < ${xs}; i++) { if (i >= uSkirtN) break; d = dLeg(p, i); if (d < best) { best = d; part = 2; } }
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
      for (int i = 0; i < ${sr}; i++) {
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
`,Qa=12,zi=1.5,ZT=Math.PI*2,Jn=ZT/Qa,qs={bob:4,sway:2,drift:1},U0={size:1.36,headW:.1275,headH:.095,headD:.125,headRound:.83,headCorner:.1,headTaper:.99,headFlat:.4,rimY:-.45,rimT:.019,antL:.045,antTilt:.15,screenW:1.17,screenH:.77,screenY:.18,screenRound:3,bezel:.18,eyes:3,eyeScale:1,gaze:0,glance:4.5,glyphRate:4,glyphPx:1.4,glyphSet:0,thrR:.0525,thrL:.015,thrFlare:.85,puffSize:.95,puffRate:.32,sparkles:3,bobAmp:.043,drift:.165,bank:.32,lookYaw:.5,skirtN:0,skirtL:.03,skirtR:.015,skirtSpread:.7,skirtZ:.1},JT={...U0,eyes:0,glyphSet:1,sparkles:0,skirtN:4,skirtL:.05,skirtR:.019,skirtSpread:.7,skirtZ:.55},jT=n=>n==="claude-code"?"claude":"generic";function QT(n,e){const t=fr(e),i={...n==="claude"?JT:U0},s=Math.floor(t()*Qa*Ct)/Ct,r=Math.floor(t()*3);i.puffRate+=(t()-.5)*.16,i.gaze+=(t()-.5)*2,i.glance+=(t()-.5)*2,i.lookYaw+=(t()-.5)*.12;const o=t();return n==="claude"&&(i.skirtL=.044+.012*o),{P:i,time:s,trim:r}}const Tt=(n=0,e=0,t=0)=>new z(n,e,t),ro=(n,e,t)=>n+(e-n)*t,dr=n=>Math.min(1,Math.max(0,n)),Rh=(n,e,t)=>{const i=dr((t-n)/(e-n));return i*i*(3-2*i)},e2=(n,e,t)=>{const i=dr(.5+.5*(e-n)/t);return ro(e,n,i)-t*i*(1-i)},t2=(n,e,t)=>-e2(-n,-e,t),n2=(n,e,t)=>{const i=Math.abs(n.x)-e.x+t,s=Math.abs(n.y)-e.y+t,r=Math.abs(n.z)-e.z+t;return Math.hypot(Math.max(i,0),Math.max(s,0),Math.max(r,0))+Math.min(Math.max(i,s,r),0)-t},i2=(n,e)=>{const t=Math.hypot(n.x/e.x,n.y/e.y,n.z/e.z),i=Math.hypot(n.x/(e.x*e.x),n.y/(e.y*e.y),n.z/(e.z*e.z));return t*(t-1)/i};function s2(n,e){return t=>{const i=dr((t.y+n.y)/(2*n.y)),s=1/ro(e[2],1,i),r=Tt(t.x*s,t.y,t.z*s);let o=ro(n2(r,n,e[0]),i2(r,n),e[1])*Math.min(1,1/s);return e[3]>.001&&(o=t2(o,-n.y*(1-e[3])-t.y,.02)),o}}function Rr(n,e,t,i=.8){let s=0,r=i;if(n(e)>0)return 0;for(let o=0;o<40;o++){const a=(s+r)/2;n(e.clone().addScaledVector(t,a))<0?s=a:r=a}return s}function r2(n){const e=Tt(n.headW,n.headH,n.headD),t=[n.headCorner*Math.min(n.headW,n.headH,n.headD),n.headRound,n.headTaper,n.headFlat],i=s2(e,t),s=Tt(),r=Tt(0,-1,0),o=n.rimY*n.headH,a=Tt(0,o,0),l={c:a,r:[Rr(i,a,Tt(1,0,0))+.35*n.rimT,Rr(i,a,Tt(0,0,1))+.35*n.rimT]},c=Tt(0,n.headH,-.12*n.headD).normalize(),h=c.clone().multiplyScalar(Rr(i,s,c)).multiplyScalar(.97),u=Tt(0,Math.cos(n.antTilt),-Math.sin(n.antTilt)).normalize(),d={a:h,b:h.clone().addScaledVector(u,n.antL)},f=Tt(0,-1,-.25).normalize(),p=Tt(0,-n.headH,-.08*n.headD).normalize(),_=p.clone().multiplyScalar(Rr(i,s,p,1)),m={a:_.clone().addScaledVector(f,-.5*n.thrL),b:_.clone().addScaledVector(f,n.thrL),axis:f},g=[];if(n.skirtN>0){const M=Math.max(1,Math.floor(n.skirtN/2)),T=[];for(let y=0;y<M;y++)T.push(M===1?1:.4+.6*y/(M-1));for(const y of[...T.map(A=>-A),...T].concat(n.skirtN%2?[0]:[]).slice(0,xs)){const A=Tt(y*n.skirtSpread*n.headW,0,n.skirtZ*n.headD),S=A.clone().addScaledVector(r,Rr(i,A,r,1)-.4*n.skirtR);g.push({a:S,b:S.clone().addScaledVector(r,n.skirtL)})}}return{head:{b:e,k:t},rim:l,ant:d,thr:m,legs:g}}const wn=(...n)=>{const e=Math.sin(n.reduce((t,i,s)=>t+i*[12.9898,78.233,37.719,4.581][s%4],0)+4.1414)*43758.5453;return e-Math.floor(e)},Ch=(n,e)=>(n%e+e)%e;function O0(n){const e=(o,a)=>{const l=o-a;return l>0&&l<.18?1-Math.sin(l/.18*Math.PI)*.88:1},t=Ch(n,Qa),i=(o,a)=>Rh(o,a,t),s=-i(1.6,2)+2*i(3,3.35)-i(4.4,4.8)+.6*i(10.9,11.2)-.6*i(11.6,11.95),r=i(5.6,6)*(1-i(10.2,10.6));return{glance:s,work:r,workT:Math.max(0,t-5.8),blink:Math.min(e(t,1),e(t,5.2),e(t,10.7))}}function o2(n){const t=dr((n-.35)/.65);return{glyphs:t,eyes:t<=0,eyeOpen:n>0?dr(1-n/.35):1}}const Ph=new ci,a2=new Zi,k0=new z;function ba(n,e){const t=n.drift*Math.sin(Jn*e*qs.drift),i=.45*n.drift*Math.sin(2*Jn*e*qs.drift),s=Math.cos(Jn*e),r=Math.cos(2*Jn*e),o=Math.sin(Jn*e),a=Math.sin(2*Jn*e),l=n.bobAmp*Math.sin(Jn*e*qs.bob),c=Math.sin(Jn*e*qs.sway),h=-n.bank*s+.05*c,u=.6*n.bank*r+.04*Math.sin(Jn*e*qs.sway+1.3),d=n.lookYaw*O0(e).glance,f=new We().compose(Tt(t,l,i),Ph.setFromEuler(a2.set(u,d,h,"YXZ")),k0.set(n.size,n.size,n.size)),p=.55*Math.hypot(o,.6*a)+.3*Math.abs(s)*(n.bank/.3)+.5*Math.max(0,Math.cos(Jn*e*qs.bob));return{m:f,effort:p}}function l2(n,e,t){const i=Qa/zi,s=ba(e,t).m.clone().invert(),r=n.thr,o=[];for(let l=0;l<wi;l++){const c=(l+.7*wn(0,l,1))/wi*zi,h=Math.floor((t-c)/zi),u=c+h*zi,d=t-u,f=Ch(h,i),p=zi*(.5+.42*wn(0,l,f,2)),_=ba(e,u),m=dr(e.puffRate*(.35+.75*_.effort));if(d>=p||wn(0,l,f,3)>m)continue;const g=d/p,M=r.b.clone().applyMatrix4(_.m),T=r.axis.clone().transformDirection(_.m),y=.3*(.7+.6*wn(0,l,f,4)),A=.22,S=y*A*(1-Math.exp(-d/A)),v=M.addScaledVector(T,S+.6*e.thrR).add(Tt((wn(0,l,f,5)-.5)*.08*d,.05*d*d-.01*d,(wn(0,l,f,6)-.5)*.08*d)),x=Rh(0,.12,g)*(1-Rh(.6,1,g)),C=.028*e.puffSize*(.75+.5*wn(0,l,f,7))*(.7+.7*g)*x;o.push({c:v.applyMatrix4(s),r:C,u:g})}const a=[];for(let l=0;l<Math.min(e.sparkles,sr);l++){const c=(l+.6*wn(l,11))/Math.max(1,e.sparkles)*zi,h=Math.floor((t-c)/zi),u=c+h*zi,d=Ch(h,i),f=t-u,p=.75;if(f>=p||wn(l,d,12)>.85){a.push({c:Tt(),s:0});continue}const _=ba(e,u).m,m=r.axis.clone().transformDirection(_),g=Tt(wn(l,d,14)-.5,.3+.4*wn(l,d,15),wn(l,d,16)-.5).multiplyScalar(.16),M=r.b.clone().applyMatrix4(_).addScaledVector(m,.03+.12*Math.sqrt(f)).addScaledVector(g,f),T=f/p;a.push({c:M.applyMatrix4(s),s:T<.2||T>.7?1:2})}return{puffs:o,sparks:a}}const c2=new Li(fs[0]-ds[0],fs[1]-ds[1],fs[2]-ds[2]).translate((fs[0]+ds[0])/2,(fs[1]+ds[1])/2,(fs[2]+ds[2])/2),Kf=n=>Array.from({length:n},()=>Tt()),Zf=(n,e,t)=>Array.from({length:e},(i,s)=>n[s]??t());function h2(n,e){const t=xe.drone[n],i=n==="claude"?[t.trim,t.trimB,t.trimC]:[t.trim];return{shell:Je(t.shell,4),trim:Je(i[e%i.length],4),acc:Je(t.accent,4),glow:Je(xe.accent.teal,4),scr:Je([...xe.crew.visor,xe.crew.glint],3),smoke:Je(t.smoke,3)}}class u2{constructor(e,t){this.look=e;const{P:i,time:s,trim:r}=QT(e,t);this.P=i,this.time=s;const o=this.lay=r2(i),a=h2(e,r),l={uInvModel:{value:new We},uModel:{value:new We},uViewProj:{value:new We},uLightLocal:{value:Tt()},uPixK:{value:.0035},uShell:{value:a.shell},uTrim:{value:a.trim},uAcc:{value:a.acc},uGlow:{value:a.glow},uScr:{value:a.scr},uSmoke:{value:a.smoke},uHeadB:{value:o.head.b},uHeadK:{value:new pt(...o.head.k)},uRimC:{value:o.rim.c},uRimR:{value:new Be(...o.rim.r)},uRimT:{value:i.rimT},uScreen:{value:new pt(i.screenW,i.screenH,i.screenY,i.screenRound)},uBezel:{value:i.bezel},uEyePhys:{value:new Be(Math.min(i.headW*ro(i.screenW,Math.sin(Math.atan(i.screenW)),i.headRound),i.headW*.95),i.headH*ro(i.screenH,Math.sin(Math.atan(i.screenH)),i.headRound))},uEyeXf:{value:new pt(0,0,i.eyeScale,1)},uGlyph:{value:new pt},uEyesOn:{value:1},uGlyphSet:{value:i.glyphSet},uEyes:{value:i.eyes},uBlink:{value:1},uAntA:{value:o.ant.a},uAntB:{value:o.ant.b},uAntR:{value:.0105},uAntTip:{value:.018},uThrA:{value:o.thr.a},uThrB:{value:o.thr.b},uThrR:{value:new Be(i.thrR,i.thrR*i.thrFlare)},uSkirtN:{value:o.legs.length},uSkA:{value:Zf(o.legs.map(c=>c.a),xs,Tt)},uSkB:{value:Zf(o.legs.map(c=>c.b),xs,Tt)},uSkR:{value:i.skirtR},uPuffN:{value:0},uPuffC:{value:Kf(wi)},uPuffR:{value:new Array(wi).fill(0)},uPuffA:{value:new Array(wi).fill(0)},uSparkN:{value:0},uSparkC:{value:Kf(sr)},uSparkS:{value:new Array(sr).fill(0)}};this.U=l,this.material=new Xt({vertexShader:pu,fragmentShader:KT,uniforms:l,side:Ft}),this.proxy=new Ut(c2,this.material),this.proxy.onBeforeRender=(c,h,u)=>{l.uViewProj.value.multiplyMatrices(u.projectionMatrix,u.matrixWorldInverse)},this.body.add(this.proxy),this.root.add(this.body)}look;root=new Nt;body=new Nt;proxy;P;lay;time;U;material;update(e,t){const{P:i,U:s}=this,r=e+this.time;ba(i,r).m.decompose(this.body.position,this.body.quaternion,this.body.scale);const a=O0(r),l=o2(a.work),c=Math.min(a.blink,l.eyeOpen);s.uBlink.value=c,s.uEyesOn.value=l.eyes?1:0,s.uEyeXf.value.set(i.glance*a.glance,i.gaze,i.eyeScale,c),s.uGlyph.value.set(l.glyphs,a.workT,i.glyphRate,i.glyphPx);const{puffs:h,sparks:u}=l2(this.lay,i,r);s.uPuffN.value=h.length,h.forEach((f,p)=>{s.uPuffC.value[p].copy(f.c),s.uPuffR.value[p]=f.r,s.uPuffA.value[p]=f.u}),s.uSparkN.value=u.length,u.forEach((f,p)=>{s.uSparkC.value[p].copy(f.c),s.uSparkS.value[p]=f.s}),s.uPixK.value=t,this.root.updateMatrixWorld(!0);const d=this.proxy.matrixWorld;s.uModel.value.copy(d),s.uInvModel.value.copy(d).invert(),d.decompose(d2,Ph,k0),s.uLightLocal.value.copy(Xn.uLight.value).applyQuaternion(Ph.invert())}dispose(){this.material.dispose()}}const d2=new z;class B0{group=new Nt;items=[];set(e){for(const t of this.items)this.group.remove(t.drone.root),t.drone.dispose();this.items=e.map(t=>({entry:t,drone:new u2(jT(t.tool),t.seed)}));for(const t of this.items)this.group.add(t.drone.root)}get entries(){return this.items.map(e=>e.entry)}spheres(e,t){return this.items.map(({entry:i})=>{const s=Tc(e,i.home,i.seed,t);return s?{centre:s.centre,radius:Pa}:null})}pose(e,t,i,s,r=[0,0,0]){const o=Ln(t)*Ci,a=2*Math.tan(i*Math.PI/360)/s;for(const{entry:l,drone:c}of this.items){const h=Tc(e,l.home,l.seed,t);c.root.visible=h!==null,h&&(c.root.position.set(h.centre[0]-r[0],h.centre[1]-r[1],h.centre[2]-r[2]),c.root.rotation.set(0,h.yaw,0),c.root.scale.setScalar(rm),c.update(Math.round(o*Ct)/Ct,a))}}dispose(){this.set([])}}const f2=["dots","cyclops","visor","binocular","three","happy","led","heartbeat","slant","x"];function p2(n,e,t){const i=fr((n^739982445)>>>0);return{eyes:Math.floor(i()*f2.length),colour:Math.floor(i()*e),phaseFrames:Math.floor(i()*t)}}const m2=`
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
`,g2=.95,v2=.03,yt={headFrac:.57,helmetSink:.05,legShare:.535,torsoW:.16,torsoD:.121,torsoCorner:.65,armLen:.19,armR:.058,armTaper:.93,armSplay:.785,elbowBend:.6,legR:.07,legTaper:.92,hipX:.09,kneeBend:1.15,mittR:.063,bootW:.065,bootH:.045,bootL:.09,bodyBlend:.042,bendBlend:.037,neckBlend:.042,partBlend:.006,ringT:.018,cuffScale:1.2,packW:.184,packH:.137,packD:.079,packRound:.53},nn=(n=0,e=0,t=0)=>new z(n,e,t),x2=(n,e,t)=>{const i=Math.abs(n.x)-e.x+t,s=Math.abs(n.y)-e.y+t,r=Math.abs(n.z)-e.z+t;return Math.hypot(Math.max(i,0),Math.max(s,0),Math.max(r,0))+Math.min(Math.max(i,s,r),0)-t};function wa(n,e,t,i=.6){let s=0,r=i;if(n(e)>0)return 0;for(let o=0;o<40;o++){const a=(s+r)/2;n(e.clone().addScaledVector(t,a))<0?s=a:r=a}return s}const sa=(n,e,t)=>nn(n*Math.sin(e)*Math.cos(t),-Math.cos(e)*Math.cos(t),Math.sin(t));function _2(n=yt){const e=n.headFrac/2,t={c:nn(0,1-e,0),r:e},i=1-2*e+n.helmetSink,s=n.legShare*i,r=(i-s)/2,o={c:nn(0,(i+s)/2,0),b:nn(n.torsoW,r,n.torsoD),corner:n.torsoCorner*Math.min(n.torsoW,r,n.torsoD)},a=A=>x2(A.clone().sub(o.c),o.b,o.corner),l=i-.7*n.armR,c=wa(a,nn(0,l,0),nn(1,0,0))+.4*n.armR,h=Math.min(n.hipX,Math.max(.02,n.torsoW-.35*n.legR)),u=nn(h,s-.1*n.legR,0),d=1.75*n.bootH,f=o.c.y+.1*r,p=wa(a,nn(0,f,0),nn(0,0,-1)),_={c:nn(0,f,-(p+.75*n.packD)),b:nn(n.packW,n.packH,n.packD),r:n.packRound*Math.min(n.packW,n.packH,n.packD)},g=[wa(a,nn(0,o.c.y,0),nn(0,0,1))-.3*Math.min(n.torsoD,.1),Math.min(.39*n.torsoW,.06),o.c.y,Math.min(.32*r,.034)],M=i-.4*n.helmetSink+n.ringT,T=(M-t.c.y)/t.r,y={c:nn(0,M,0),r:t.r*Math.sqrt(Math.max(.02,1-T*T))+.2*n.ringT};return{P:n,head:t,torso:o,shoulder:nn(c,l,0),hip:u,ankleY:d,pack:_,panel:g,collar:y,field:a}}function M2(n,e,t,i,s){const{P:r}=n,o=Math.PI*2/t,a=Math.sin(e*2*o),l=[r.armR,r.armR*r.armTaper,r.legR,r.legR*r.legTaper];for(const[c,h]of[[0,-1],[3,1]]){const u=Math.sin(e*2*o+.6+h*.4),d=n.shoulder.clone().setX(h*n.shoulder.x),f=sa(h,r.armSplay+.03*a,.3),p=sa(h,r.armSplay*.27+.04*a,r.elbowBend*(1+.14*u)),_=d.clone().addScaledVector(f,r.armLen*.51);i[c].copy(d),i[c+1].copy(_),i[c+2].copy(_).addScaledVector(p,r.armLen*.49);const m=c/3;s[m]={c:d.clone().addScaledVector(f,.3*r.armR),a:f,r:r.armR+.25*r.ringT},s[4+m]={c:i[c+2].clone().addScaledVector(p,-.15*r.ringT),a:p,r:l[1]*r.cuffScale}}for(const[c,h,u]of[[6,-1,1],[9,1,.82]]){const d=r.kneeBend*u*(1+.12*Math.sin(e*2*o+h)),f=n.hip.clone().setX(h*n.hip.x),p=.45*d,_=.55*d,m=(f.y-n.ankleY)/(Math.cos(p)+Math.cos(_)),g=sa(h,.06,p),M=sa(h,.02,-_);i[c].copy(f),i[c+1].copy(f).addScaledVector(g,m),i[c+2].copy(i[c+1]).addScaledVector(M,m);const T=(c-6)/3,y=wa(n.field,f,g,.3);s[2+T]={c:f.clone().addScaledVector(g,y+.2*r.ringT),a:g,r:r.legR+.25*r.ringT},s[6+T]={c:i[c+2].clone().addScaledVector(M,-1.1*r.ringT-.2*r.bootH),a:M,r:l[3]*r.cuffScale}}}const ps=[-.64,-.06,-.52],ms=[.64,1.06,.52],En=_2(),St=n=>{const e=String(n);return/[.e]/.test(e)?e:`${e}.0`},Ys=n=>`vec3(${St(n.x)}, ${St(n.y)}, ${St(n.z)})`,y2=`
  uniform vec3 uJ[12];
  uniform vec3 uRingC[8];
  uniform vec3 uRingA[8];
  uniform float uRingR[8];

  const vec3 BMIN = vec3(${ps.map(St).join(", ")});
  const vec3 BMAX = vec3(${ms.map(St).join(", ")});
  const vec3 HEAD = ${Ys(En.head.c)};
  const float HEAD_R = ${St(En.head.r)};
  const vec3 TORSO_C = ${Ys(En.torso.c)};
  const vec3 TORSO_B = ${Ys(En.torso.b)};
  const float TORSO_R = ${St(En.torso.corner)};
  const vec3 PACK_C = ${Ys(En.pack.c)};
  const vec3 PACK_B = ${Ys(En.pack.b)};
  const float PACK_R = ${St(En.pack.r)};
  const vec3 COLLAR_C = ${Ys(En.collar.c)};
  const float COLLAR_R = ${St(En.collar.r)};
  const vec4 PANEL = vec4(${En.panel.map(St).join(", ")}); // chest panel: front z, half-width, centre y, half-height
  const vec4 LIMB_R = vec4(${[yt.armR,yt.armR*yt.armTaper,yt.legR,yt.legR*yt.legTaper].map(St).join(", ")}); // arm at shoulder, wrist; leg at hip, ankle
  const float MITT_R = ${St(yt.mittR)};
  const vec3 BOOT_B = vec3(${[yt.bootW,yt.bootH,yt.bootL].map(St).join(", ")});
  const float BOOT_R = ${St(.8*Math.min(yt.bootW,yt.bootH,yt.bootL))};
  const vec3 BOOT_OFF = vec3(0.0, ${St(-.75*yt.bootH)}, ${St(.31*yt.bootL)});
  const float RING_T = ${St(yt.ringT)};
  const float K_NECK = ${St(yt.neckBlend)}, K_BODY = ${St(yt.bodyBlend)}, K_BEND = ${St(yt.bendBlend)}, K_PART = ${St(yt.partBlend)};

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
`,S2=`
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
  ${hi}
  ${m2}
  ${y2}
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
`,b2=new Li(ms[0]-ps[0],ms[1]-ps[1],ms[2]-ps[2]).translate((ms[0]+ps[0])/2,(ms[1]+ps[1])/2,(ms[2]+ps[2])/2),Jf=Object.keys(xe.crew.contributors);function w2(n){const e=p2(n,Jf.length,cn*Ct);return{eyes:e.eyes,colour:Jf[e.colour],phase:e.phaseFrames/Ct}}function E2(n,e){const t=((n+e*.37)%cn+cn)%cn;return t>.18?1:1-Math.sin(t/.18*Math.PI)*.88}function A2(n){const e=Math.PI*2/cn;return{bob:Math.sin(n*2*e)*.05,roll:Math.sin(n*e)*.07,pitch:Math.sin(n*e+1.3)*.05}}const jf=new ci,T2=new z,R2=new z;class C2{constructor(e){this.look=e,this.lift.position.y=v2,this.body.scale.setScalar(g2),this.root.add(this.lift),this.lift.add(this.body);const t=xe.crew,i=t.contributors[e.colour],s={uInvModel:{value:new We},uModel:{value:new We},uViewProj:{value:new We},uLightLocal:{value:new z},uSuit:{value:Je(t.suit,4)},uGear:{value:Je(t.gear,4)},uAccent:{value:Je(i,4)},uVisor:{value:Je(t.visor,2)},uGlint:{value:Je([t.glint],1)[0]},uEyeGlow:{value:Je([i[2]],1)[0]},uEyes:{value:e.eyes},uBlink:{value:1},uJ:{value:this.joints},uRingC:{value:Array.from({length:8},()=>new z)},uRingA:{value:Array.from({length:8},()=>new z(0,1,0))},uRingR:{value:new Array(8).fill(.05)}};this.material=ys(S2,s,{vertexShader:pu,side:Ft}),this.proxy=new Ut(b2,this.material),this.proxy.onBeforeRender=(r,o,a)=>{this.material.uniforms.uViewProj.value.multiplyMatrices(a.projectionMatrix,a.matrixWorldInverse)},this.body.add(this.proxy)}look;root=new Nt;lift=new Nt;body=new Nt;proxy;material;joints=Array.from({length:12},()=>new z);rings=[];update(e){const t=e+this.look.phase,i=this.material.uniforms;M2(En,t,cn,this.joints,this.rings),this.rings.forEach((o,a)=>{i.uRingC.value[a].copy(o.c),i.uRingA.value[a].copy(o.a).normalize(),i.uRingR.value[a]=o.r});const s=A2(t);this.body.position.y=s.bob,this.body.rotation.set(s.pitch,0,s.roll),i.uBlink.value=E2(t,this.look.phase),this.root.updateMatrixWorld(!0);const r=this.proxy.matrixWorld;i.uModel.value.copy(r),i.uInvModel.value.copy(r).invert(),r.decompose(T2,jf,R2),i.uLightLocal.value.copy(Xn.uLight.value).applyQuaternion(jf.invert())}dispose(){this.material.dispose()}}const P2=n=>`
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
  ${hi}
  ${g_(n)}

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
    if (r == ${hm}) return uLights[uLightOn[light] > 0.5 ? 1 : 0]; // the beacon is unlit
    if (r == ${cm}) {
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
`,L2=xe.ship.hull,I2={...xe.ship.cap,trim:xe.ship.cap.shell,metal:xe.ship.cap.shell,interior:xe.ship.cap.shell,flame:xe.ship.cap.shell,lights:xe.ship.cap.shell},D2=n=>{const{lo:e,hi:t}=Xa(n);return new Li(t[0]-e[0],t[1]-e[1],t[2]-e[2]).translate((t[0]+e[0])/2,(t[1]+e[1])/2,(t[2]+e[2])/2)},Qf=new ci,N2=new z,F2=new z;class ep{constructor(e,t){this.spec=e,this.geometry=D2(e),this.material=ys(P2(e),{uInvModel:{value:new We},uModel:{value:new We},uViewProj:{value:new We},uLightLocal:{value:new z},uShell:{value:Je(t.shell,4)},uTrim:{value:Je(t.trim,4)},uMetal:{value:Je(t.metal,4)},uGold:{value:Je(t.gold,4)},uInterior:{value:Je(t.interior,1)[0]},uFlame:{value:Je(t.flame,4)},uLights:{value:Je(t.lights,2)},uFlameL:{value:new Array(Vr).fill(0)},uFlameW:{value:Array.from({length:Vr},()=>new Be)},uLightOn:{value:new Array(Rc).fill(0)},uFlameOn:{value:e.flames.length>0?1:0}},{vertexShader:pu,side:Ft}),this.mesh=new Ut(this.geometry,this.material),this.mesh.onBeforeRender=(i,s,r)=>{this.material.uniforms.uViewProj.value.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse)}}spec;mesh;material;geometry;sync(e){const t=this.material.uniforms,i=this.mesh.matrixWorld;t.uModel.value.copy(i),t.uInvModel.value.copy(i).invert(),i.decompose(N2,Qf,F2),t.uLightLocal.value.copy(Xn.uLight.value).applyQuaternion(Qf.invert()),this.spec.flames.forEach((s,r)=>{const o=Lv(e,r);t.uFlameL.value[r]=s.len*o.len,t.uFlameW.value[r].set(o.dx,o.dz)}),this.spec.lights.forEach((s,r)=>{t.uLightOn.value[r]=Iv(s,e)?1:0})}dispose(){this.material.dispose(),this.geometry.dispose()}}class z0{group=new Nt;idle=new Nt;scaled=new Nt;hull=null;cap=new ep(sd,I2);crew=[];shipSpec=null;constructor(){this.scaled.scale.setScalar(Vn),this.group.add(this.idle),this.idle.add(this.scaled),this.cap.mesh.rotation.x=sd.tilt,this.group.visible=!1}get spec(){return this.shipSpec}get riders(){return this.crew}set(e){if(this.clear(),e.length===0)return;const t=this.shipSpec=kp(e.length);this.hull=new ep(t,L2),this.scaled.add(this.hull.mesh),e.forEach((i,s)=>{const r=t.seats[s];if(!i||!r)return;const o=new C2(w2(i.seed));o.root.position.set(...r.p),o.root.rotation.set(0,r.yaw,0),i.captain&&r.captain&&o.body.add(this.cap.mesh),this.scaled.add(o.root),this.crew.push({rider:i,seat:s,astronaut:o})}),this.group.visible=!0}pose(e,t,i=[0,0,0]){if(!this.hull)return;const s=Es(e,t),r=Math.round(Ln(t)*Ci*Ct)/Ct;this.group.position.set(s.centre[0]-i[0],s.centre[1]-i[1],s.centre[2]-i[2]),this.group.rotation.set(0,s.yaw,0);const o=Fp(r);this.idle.position.y=o.bob*Vn,this.idle.rotation.set(o.pitch,0,o.roll),this.group.updateMatrixWorld(!0),this.hull.sync(r);for(const a of this.crew)a.astronaut.update(r);this.cap.sync(r)}clear(){this.hull&&(this.scaled.remove(this.hull.mesh),this.hull.dispose());for(const e of this.crew)this.scaled.remove(e.astronaut.root),e.astronaut.dispose();this.cap.mesh.removeFromParent(),this.hull=null,this.shipSpec=null,this.crew=[],this.group.visible=!1}dispose(){this.clear(),this.cap.dispose()}}const U2={uFogTeal:{value:Hn(xe.accent.teal[3])}};class O2{constructor(e){this.plan=e;const t=e.territory.cells;this.data=new Float32Array(t*Ca*4),this.tex=new Ya(this.data,t,Ca,Cn,Rn),this.tex.magFilter=this.tex.minFilter=_t,this.tex.generateMipmaps=!1,this.uniforms={...U2,uFogOn:{value:0},uFogCells:{value:this.tex},uFogN:{value:t},uFogWin:{value:e.window},uFogPulse:{value:new pt(0,1,0,0)},uFogToSurface:{value:new We}},this.at=e.fileIds.map(()=>({level:2,from:2,kind:0,progress:0})),this.set(this.at,null)}plan;uniforms;data;tex;sky=null;at;draw(e){this.sky=e,e.set(this.at)}set(e,t){this.at=e,Lx(this.plan,e,this.data),this.tex.needsUpdate=!0;const i=this.uniforms,s=i.uFogPulse.value;if(t){const r=bs(this.plan.territory.cells);s.set(r[3*t.cell],r[3*t.cell+1],r[3*t.cell+2],Math.max(1e-4,t.progress))}else s.w=0;i.uFogOn.value=t||e.some(r=>r.level>0||r.kind!==0)?1:0,this.sky?.set(e)}dispose(){this.tex.dispose()}}const k2=512,B2=1.6,tp=new We,z2=new z,G2=new z,H2=new z;function V2(n){const e=Math.hypot(n.dir[0],n.dir[1],n.dir[2]),t=[n.dir[0]/e,n.dir[1]/e,n.dir[2]/e],{east:i,north:s}=ha(t);tp.makeBasis(z2.set(i[0],i[1],i[2]).multiplyScalar(n.size*n.stretch),G2.set(t[0],t[1],t[2]).multiplyScalar(n.size*n.flat),H2.set(s[0],s[1],s[2]).multiplyScalar(n.size));const r=im(n);return tp.setPosition(t[0]*r,t[1]*r,t[2]*r)}class pc{constructor(e,t,i){this.src=e,this.material=t,this.group=i,this.build(k2)}src;material;group;mesh;mass;geos;detail="far";build(e){this.mass=new io(new Float32Array(e*4),4),this.geos={near:this.src.near.clone(),far:this.src.far.clone(),tiny:this.src.tiny.clone()};for(const t of Object.values(this.geos))t.setAttribute("aMass",this.mass);this.mesh=new so(this.geos[this.detail],this.material,e),this.mesh.boundingSphere=new ji(new z,B2),this.mesh.count=0,this.mesh.visible=!1,this.group.add(this.mesh)}set(e){let t=!1;if(e.length>this.mass.count){let i=this.mass.count;for(;i<e.length;)i*=2;this.dispose(),this.group.remove(this.mesh),this.build(i),t=!0}for(let i=0;i<e.length;i++){const s=e[i];this.mesh.setMatrixAt(i,V2(s)),s.anchor?this.mass.setXYZW(i,s.anchor[0],s.anchor[1],s.anchor[2],1):this.mass.setXYZW(i,0,0,0,0)}return this.mesh.count=e.length,this.mesh.visible=e.length>0,this.mesh.instanceMatrix.needsUpdate=!0,this.mass.needsUpdate=!0,t}lod(e){this.detail=e,this.mesh.geometry=this.geos[e]}dispose(){for(const e of Object.values(this.geos))e.dispose();this.mesh.dispose()}}class $2{constructor(e,t,i,s){this.geos=i,this.mats=s,this.plan=new Gx(e,t),this.cloud=new pc(i,s.cloud,this.group),this.shadow=this.shadowMesh(),this.teal=new pc(i,s.teal,this.group),this.mist=new pc(i,s.mist,this.group)}geos;mats;group=new Nt;plan;cloud;teal;mist;shadow;shadowOn=!0;key="";shadowMesh(){const e=new so(this.geos.far,this.mats.shadow,0);return e.instanceMatrix=this.cloud.mesh.instanceMatrix,e.boundingSphere=this.cloud.mesh.boundingSphere,e.count=0,e.visible=!1,this.group.add(e),e}set(e){const t=e.map(s=>`${s.level}${s.from}${s.kind}${s.progress}`).join(",");if(t===this.key)return;this.key=t;const i=this.plan.at(e);this.cloud.set(i.cloud)&&(this.group.remove(this.shadow),this.shadow.dispose(),this.shadow=this.shadowMesh()),this.teal.set(i.teal),this.mist.set(i.mist),this.shadow.count=this.cloud.mesh.count,this.shadow.visible=this.shadowOn&&this.shadow.count>0}lod(e,t){for(const i of[this.cloud,this.teal,this.mist])i.lod(e);this.shadowOn=t,this.shadow.visible=t&&this.shadow.count>0}dispose(){for(const e of[this.cloud,this.teal,this.mist])e.dispose();this.shadow.dispose()}}function G0(n){const e=new io(new Float32Array(Math.max(1,n)*4).fill(0),4);for(let t=0;t<n;t++)e.setXYZW(t,2,0,0,2);return e}function np(n,e){e.forEach((t,i)=>n.setXYZW(i,t.level,t.kind,t.progress,t.from)),n.needsUpdate=!0}const W2=1.2,X2=new z(-.12,.28,.64),q2=.2,Y2=`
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
`,K2=`
  uniform vec3 uLight;
  uniform vec3 uBands;
  uniform vec3 uMetal[4];
  uniform vec3 uDark;
  uniform vec3 uTeal[4];
  ${hi}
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
`,Z2=`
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
`,J2=`
  uniform vec3 uEdge[2]; // bright, dim
  ${hi}
  in vec3 vPosW;
  flat in float vEdge;
  void main() {
    gl_FragColor = vec4(depthFade(vEdge < 1.5 ? uEdge[0] : uEdge[1], vPosW, 1.0), 1.0);
  }
`,j2=`
  in float aOn;
  out vec3 vPosW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = aOn > 0.5 ? projectionMatrix * viewMatrix * wp : vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 2.0;
  }
`,Q2=`
  uniform vec3 uColor;
  ${hi}
  in vec3 vPosW;
  void main() {
    gl_FragColor = vec4(depthFade(uColor, vPosW, 1.0), 1.0);
  }
`;function eR(n){let e;return n.shape==="box"?e=new Li(n.size[0],n.size[1],n.size[2]):(e=new hu(n.r2??n.r,n.r,n.len,12,1),n.axis!=="y"&&e.rotateZ(-Math.PI/2)),e.translate(n.pos[0],n.pos[1],n.pos[2]),e}function tR(n,e){const t=o=>`${n[3*o].toFixed(4)},${n[3*o+1].toFixed(4)},${n[3*o+2].toFixed(4)}`,i=new Map,s=n.length/3;for(let o=0;o<s;o++){const a=i.get(t(o))??[0,0,0];i.set(t(o),[a[0]+e[3*o],a[1]+e[3*o+1],a[2]+e[3*o+2]])}const r=new Float32Array(n.length);for(let o=0;o<s;o++){const[a,l,c]=i.get(t(o)),h=Math.hypot(a,l,c)||1;r.set([a/h,l/h,c/h],3*o)}return r}const us=(n,e)=>new Ri(new Float32Array(n*e),e).setUsage(zy);function nR(n){const[e,t,i,s]=n;return[1-2*(t*t+i*i),2*(e*t-i*s),2*(e*i+t*s),2*(e*t+i*s),1-2*(e*e+i*i),2*(t*i-e*s),2*(e*i-t*s),2*(t*i+e*s),1-2*(e*e+t*t)]}class iR{group=new Nt;slots=[];geometry=new Wt;lightGeometry=new Wt;meshes;bodyMat;outlineMat;lightMat;constructor(){this.bodyMat=new Xt({vertexShader:Y2,fragmentShader:K2,uniforms:{...Xn,uBands:{value:X2},uMetal:{value:Je(xe.debris.metal,4)},uDark:{value:Hn(xe.debris.metal[0])},uTeal:{value:Je(xe.accent.teal,4)}}}),this.outlineMat=new Xt({vertexShader:Z2,fragmentShader:J2,side:Ft,uniforms:{...Xn,uPxH:{value:180},uPx:{value:W2},uEdge:{value:[Hn(xe.debris.outline.bright),Hn(xe.debris.outline.dim)]}}}),this.lightMat=new Xt({vertexShader:j2,fragmentShader:Q2,uniforms:{...Xn,uColor:{value:Hn(xe.debris.light)}}});const e=new Ut(this.geometry,this.bodyMat),t=new Ut(this.geometry,this.outlineMat),i=new cu(this.lightGeometry,this.lightMat);for(const s of[e,t,i])s.frustumCulled=!1,s.matrixAutoUpdate=!1,this.group.add(s);this.meshes={body:e,outline:t,lights:i},this.set([])}get entries(){return this.slots.map(e=>e.entry)}set(e){const t=[],i=[],s=[],r=[],o=[],a=[],l=[];this.slots=e.map(f=>{const p=f.piece,_=p.frags.map(m=>{const g=t.length/3,M=[],T=[];for(const S of p.parts){if(S.frag!==m.id)continue;const v=eR(S),x=v.getAttribute("position"),C=v.getAttribute("normal"),R=v.getAttribute("uv"),L=t.length/3+M.length/3;for(let D=0;D<x.count;D++)M.push(x.getX(D),x.getY(D),x.getZ(D)),T.push(C.getX(D),C.getY(D),C.getZ(D)),s.push(R.getX(D),R.getY(D)),o.push(...S.shape==="box"&&S.grid?S.grid:[0,0,0,0]),a.push(p.scorch,p.cell,p.hashOff,p.outline==="bright"?1:2);const I=v.getIndex();for(let D=0;D<I.count;D++)l.push(L+I.getX(D));v.dispose()}const y=tR(M,T);r.push(...M);const A=new Float32Array(M.length);for(let S=0;S<M.length;S+=3)for(let v=0;v<3;v++)A[S+v]=M[S+v]-m.centre[v];return t.push(...A),i.push(...T),{start:g,count:M.length/3,pos:A,nrm:Float32Array.from(T),out:y,edge:p.outlineFrags.includes(m.id)}});return{entry:f,spans:_,lights:[]}});let c=0;for(const f of this.slots){const p=f.entry.piece;f.lights=p.lights.map(_=>{const m=p.frags.findIndex(M=>M.id===_.frag),g=p.frags[m].centre;return{light:_,frag:m,rel:[_.pos[0]-g[0],_.pos[1]-g[1],_.pos[2]-g[2]],at:c++}})}const h=t.length/3,u=new Wt,d=new Wt;u.setIndex(l),u.setAttribute("position",us(h,3)),u.setAttribute("normal",us(h,3)),u.setAttribute("aOutline",us(h,3)),u.setAttribute("aShadow",us(h,4)),u.setAttribute("aState",us(h,2)),u.setAttribute("aNormalL",new ut(i,3)),u.setAttribute("uv",new ut(s,2)),u.setAttribute("aLocal",new ut(r,3)),u.setAttribute("aGrid",new ut(o,4)),u.setAttribute("aStyle",new ut(a,4)),d.setAttribute("position",us(c,3)),d.setAttribute("aOn",us(c,1)),this.geometry.dispose(),this.lightGeometry.dispose(),this.geometry=u,this.lightGeometry=d,this.meshes.body.geometry=u,this.meshes.outline.geometry=u,this.meshes.lights.geometry=d,this.group.visible=this.slots.length>0}pose(e,t,i,s,r=null){if(this.group.visible=this.slots.length>0,this.slots.length===0)return;this.outlineMat.uniforms.uPxH.value=i;const o=Ln(t),a=this.geometry,l=a.getAttribute("position").array,c=a.getAttribute("normal").array,h=a.getAttribute("aOutline").array,u=a.getAttribute("aShadow").array,d=a.getAttribute("aState").array,f=this.lightGeometry.getAttribute("position").array,p=this.lightGeometry.getAttribute("aOn").array;for(const _ of this.slots){const{piece:m,sweep:g}=_.entry,M=ws(e,m.home,t),T=g===null?null:U_((t-g)/Ct);if(!M||T?.gone){this.collapse(_,l,u,d,p);continue}const y=M.centre[0]-s[0],A=M.centre[1]-s[1],S=M.centre[2]-s[2],v=k_(m,o,T),x=T?T.flash:m.id===r?q2:0,C=v.map(R=>nR(B_(Pc(...R.tumble),Pc(...R.spin))));_.spans.forEach((R,L)=>{const I=v[L],D=C[L],E=m.scale*I.scale,N=y+I.centre[0],O=A+I.centre[1],U=S+I.centre[2],X=!T&&R.edge?1:0;for(let G=0;G<R.count;G++){const W=3*(R.start+G),J=3*G,he=R.pos[J]*E,Ae=R.pos[J+1]*E,Y=R.pos[J+2]*E;l[W]=N+D[0]*he+D[1]*Ae+D[2]*Y,l[W+1]=O+D[3]*he+D[4]*Ae+D[5]*Y,l[W+2]=U+D[6]*he+D[7]*Ae+D[8]*Y;const re=R.nrm[J],ye=R.nrm[J+1],Re=R.nrm[J+2];c[W]=D[0]*re+D[1]*ye+D[2]*Re,c[W+1]=D[3]*re+D[4]*ye+D[5]*Re,c[W+2]=D[6]*re+D[7]*ye+D[8]*Re;const pe=R.out[J],De=R.out[J+1],dt=R.out[J+2];h[W]=D[0]*pe+D[1]*De+D[2]*dt,h[W+1]=D[3]*pe+D[4]*De+D[5]*dt,h[W+2]=D[6]*pe+D[7]*De+D[8]*dt;const Ce=4*(R.start+G);u[Ce]=y,u[Ce+1]=A,u[Ce+2]=S,u[Ce+3]=M.radius;const K=2*(R.start+G);d[K]=x,d[K+1]=X}});for(const R of _.lights){const L=v[R.frag],I=C[R.frag],D=m.scale*L.scale,[E,N,O]=[R.rel[0]*D,R.rel[1]*D,R.rel[2]*D];f[3*R.at]=y+L.centre[0]+I[0]*E+I[1]*N+I[2]*O,f[3*R.at+1]=A+L.centre[1]+I[3]*E+I[4]*N+I[5]*O,f[3*R.at+2]=S+L.centre[2]+I[6]*E+I[7]*N+I[8]*O,p[R.at]=!T&&O_(R.light,o)?1:0}}for(const _ of["position","normal","aOutline","aShadow","aState"])a.getAttribute(_).needsUpdate=!0;this.lightGeometry.getAttribute("position").needsUpdate=!0,this.lightGeometry.getAttribute("aOn").needsUpdate=!0}collapse(e,t,i,s,r){for(const o of e.spans)for(let a=0;a<o.count;a++)t.fill(0,3*(o.start+a),3*(o.start+a)+3),i.fill(0,4*(o.start+a),4*(o.start+a)+4),s.fill(0,2*(o.start+a),2*(o.start+a)+2);for(const o of e.lights)r[o.at]=0}spheres(e,t){const i=Ln(t);return this.slots.map(({entry:{piece:s,sweep:r}})=>{const o=ws(e,s.home,t);if(!o||r!==null&&t>=r)return null;const a=qh(s.orbit,i);return{centre:[o.centre[0]+a[0],o.centre[1]+a[1],o.centre[2]+a[2]],radius:s.bound}})}sweeping(e){return this.slots.some(t=>t.entry.sweep!==null&&e<t.entry.sweep+Math.ceil(fn.end*Ct))}dispose(){this.geometry.dispose(),this.lightGeometry.dispose(),this.bodyMat.dispose(),this.outlineMat.dispose(),this.lightMat.dispose()}}const rt=xe.world,H0={float:0,mass:2,size:1,lift:1,strays:0,flat:.6,stretch:1,fissure:!1},sR={...H0,ramp:rt.spore,cover:.27,gain:.62,float:.05,mass:2.2,size:.7,lift:1.1,strays:.05},rR={...H0,ramp:rt.ash,cover:.08,gain:.3,size:.45,lift:.3,flat:.3,stretch:3,fissure:!0},oR={lush:{id:mn.lush,ramps:[rt.ocean,rt.land,rt.cap,rt.glow],sea:[.47,.55],weather:null,haze:null},ocean:{id:mn.ocean,ramps:[rt.water,rt.land,rt.cap,rt.glow],sea:[.7,.73],weather:null,haze:rt.haze.ocean},ice:{id:mn.ice,ramps:[rt.ice,rt.crevasse,rt.water,rt.glow],sea:[.5,.5],weather:null,haze:rt.haze.ice},toxic:{id:mn.toxic,ramps:[rt.sludge,rt.toxic,rt.fungus,rt.glow],sea:[.5,.56],weather:sR,haze:rt.haze.toxic},desert:{id:mn.desert,ramps:[rt.sand,rt.rock,rt.cap,rt.glow],sea:[.5,.5],weather:null,haze:null},lava:{id:mn.lava,ramps:[rt.crust,rt.crust,rt.ash,rt.glow],sea:[.5,.5],weather:rR,haze:null}},ip=new fo(1,72,48),Cr={nearPx:48,shadowMinPx:16,tinyPx:24},V0=n=>{const e=n.getAttribute("position"),t=n.getAttribute("normal");for(let i=0;i<e.count;i++)t.setXYZ(i,e.getX(i),e.getY(i),e.getZ(i));return n},sp=new Za(1,1),rp=V0(new Za(1,0)),aR=V0(new uu(1,0)),$0=new fo(1,20,14),lR=3200,cR=n=>{const{max:e,from:t,to:i}=jt.lift;return e*(1-oS.clamp((n-t)/(i-t),0,1))};function W0(n){return Array.from({length:n},(e,t)=>{const i=1-(t+.5)/n*2,s=Math.sqrt(1-i*i),r=t*2.39996;return[Math.cos(r)*s,i,Math.sin(r)*s]})}const X0=(n,e)=>[...n].sort((t,i)=>i-t)[Math.round(e*n.length)];function q0(n,e){const t=new Map;return i=>{const s=i.join(",");let r=t.get(s);return r===void 0&&t.set(s,r=yx(i,n,e)),r}}function op({freq:n,pool:e},t){const i=q0(t,e.scale);return X0(W0(3e3).map(s=>i(_x(s[0]*n+t[0],s[1]*n+t[1],s[2]*n+t[2]))),e.share)}const Fr=n=>new z(n[0],n[1],n[2]);function hR(n){const e=oR[n.look],t=new Nt,i=new Nt;i.scale.setScalar(n.radius),t.add(i);const s=fr(n.seed*7919+13),r=[s()*50,s()*50,s()*50],[o,a]=e.sea,l=o+s()*(a-o),c=cR(n.radius),h=n.look==="lava"?op(jt.lava,r):n.look==="ice"?op(jt.ice,[r[1],r[2],r[0]]):9,[u,d,f,p]=e.ramps,_=new O2(Px(n.surface)),m=ys(zA,{..._.uniforms,uBiome:{value:e.id},uA:{value:Je(u,5)},uB:{value:Je(d,5)},uC:{value:Je(f,5)},uG:{value:Je(p,3)},uSeedOff:{value:Fr(r)},uSea:{value:l},uPoolCut:{value:h},uCrackLift:{value:c},uBands:{value:new z(.2,.58,.86)},uLavaTime:{value:new Be(1,0)}}),g=new Nt,M=new Ut(ip,m);g.add(M),i.add(g);const T=[m,_];let y=null;if(e.haze){const W=ys(XA,{..._.uniforms,uHaze:{value:Je([e.haze],1)[0]}});y=new Ut(ip,W),y.scale.setScalar(1.06),i.add(y),T.push(W)}const A={value:new z},S={value:n.radius},v={value:new We},x={value:new z(-.3,.12,.42)},C=(W,J,he=0)=>ys(WA,{..._.uniforms,uRadius:S,uSmoke:{value:he},uRamp:{value:Je(W,4)},uCenter:A,uBands:x,uFogSky:{value:J}},{vertexShader:$A}),R=W=>new Xt({vertexShader:HA,fragmentShader:VA,side:ii,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{...m.uniforms,uCenter:A,uRadius:S,uToSurface:v,uFogSky:{value:W},uShadowReach:{value:GA}}}),L=new Nt;i.add(L);let I=null,D=null,E=null;if(e.weather){const W=uR(e.weather,n.seed,s,r,h,c),J=C(e.weather.ramp,0,e.weather.fissure?1:0),he=sp.clone(),Ae=rp.clone();if(he.setAttribute("aMass",W.mass),Ae.setAttribute("aMass",W.mass),E={near:he,far:Ae},I=new so(Ae,J,W.matrices.length),W.matrices.forEach((Y,re)=>I.setMatrixAt(re,Y)),I.computeBoundingSphere(),L.add(I),T.push(J,he,Ae,I),!e.weather.fissure){const Y=R(0);D=new so(Ae,Y,0),D.instanceMatrix=I.instanceMatrix,D.count=I.count,D.boundingSphere=I.boundingSphere,L.add(D),T.push(Y,D)}}const N={cloud:C(xe.world.cloud,1),teal:C(xe.accent.teal,1),mist:C(xe.fog.mist,1),shadow:R(1)},O=new $2(_.plan,n.seed,{near:sp,far:rp,tiny:aR},N);g.add(O.group),_.draw(O),T.push(...Object.values(N),O);let U=null,X=null;if(n.moons.length>0){const W=A0(xe.world.moonBody),J=$0.clone();X=G0(n.moons.length),J.setAttribute("aFog",X),U=T0(W,n.moons.length,za(n),J),t.add(U),T.push(W,J,U)}function G(W,J,he){t.position.set(J[0],J[1],J[2]),I&&E&&(I.geometry=he>=Cr.nearPx?E.near:E.far,D&&(D.geometry=I.geometry,D.visible=he>=Cr.shadowMinPx)),O.lod(he>=Cr.nearPx?"near":he>=Cr.tinyPx?"far":"tiny",he>=Cr.shadowMinPx);const Ae=Ei(W,qi.surface);g.rotation.y=-Ae,L.rotation.y=-Ei(W,qi.clouds);const Y=Ei(W,qi.lava);m.uniforms.uLavaTime.value.set(Math.cos(Y),Math.sin(Y)),U&&R0(U,n.moons.map(re=>Ga(re,W)),oo),A.value.copy(t.position),t.updateMatrixWorld(!0),v.value.copy(M.matrixWorld).invert(),_.uniforms.uFogToSurface.value.copy(v.value)}return{model:n,root:t,fog:_,moonFog:X,update:G,dispose:()=>{for(const W of T)W.dispose()}}}function uR(n,e,t,i,s,r){const o=[],a=[];let l=-1;const c=(x,C,R,L,I)=>{if(o.length>=lR)return;const D=zr(x),{east:E,north:N}=ha(D),O=new We().makeBasis(Fr(E).multiplyScalar(C*I),Fr(D).multiplyScalar(C*L),Fr(N).multiplyScalar(C));O.setPosition(Fr(D).multiplyScalar(1+n.float+C*L*(.75+R*.5))),a.push(l),o.push(O)},h=(x,C,R,L,I,D)=>{c(x,C,R,I,D);const{east:E,north:N}=ha(zr(x));for(let O=0;O<L;O++){const U=t()*Math.PI*2,X=C*(.9+t()*.5),G=Math.cos(U)*X*1.4*D,W=Math.sin(U)*X*.7;c([x[0]+E[0]*G+N[0]*W,x[1]+E[1]*G+N[1]*W,x[2]+E[2]*G+N[2]*W],C*(.5+t()*.25),R*.5,I,D)}},u=Math.min(1,n.cover*n.gain),d=n.fissure?4e3:Math.round(1500/n.size**2),f=W0(d);let p;if(n.fissure){const{freq:x,cut:C,half:R,tip:L,pool:I}=jt.lava,D=Hi(e*23+3),E=q0(i,I.scale);p=f.map(N=>{const{edge:O,own:U,across:X}=Mx(N[0]*x+i[0],N[1]*x+i[1],N[2]*x+i[2]),G=[U,X].filter(W=>E(W)>s).length;return G===2||G===0&&bx(Sx(N,x,i),C,r)*R<L?-1:1-O/x*8+(D(N[0]*1.6,N[1]*1.6,N[2]*1.6)-.5)*.25})}else{const x=Hi(e*31+5),C=Hi(e*17+9),R=n.mass;p=f.map(L=>Math.max(x(L[0]*R+4,L[1]*R,L[2]*R),C(L[0]*.9,L[1]*6+2,L[2]*.9)))}const _=u>0?X0(p,Math.min(u,(d-1)/d))-.012:1/0,m=n.fissure?[]:f.map((x,C)=>C).filter(x=>p[x]-_>.012),g=new Map(m.map(x=>[x,x])),M=x=>{for(;g.get(x)!==x;)g.set(x,g.get(g.get(x))),x=g.get(x);return x},T=Math.cos(1.8*Math.sqrt(4*Math.PI/d));for(let x=0;x<m.length;x++)for(let C=x+1;C<m.length;C++)Qt(f[m[x]],f[m[C]])>T&&g.set(M(m[x]),M(m[C]));const y=new Map,A=[];for(const x of m){const C=M(x);y.has(C)||(y.set(C,A.length),A.push([])),y.set(x,y.get(C)),A[y.get(C)].push(x)}for(let x=0;x<d;x++){const C=p[x]-_,R=[(t()-.5)*.05,(t()-.5)*.05,(t()-.5)*.05],L=f[x],I=[L[0]+R[0],L[1]+R[1],L[2]+R[2]];if(l=y.get(x)??-1,n.fissure){if(C<=.012)continue;l=-1;const{east:D}=ha(L),E=(.022+t()*.014)*n.size*2,N=2+Math.floor(t()*3);for(let O=0;O<=N;O++){const U=O*E*n.stretch*1.1;c([L[0]+D[0]*U,L[1]+D[1]*U,L[2]+D[2]*U],E*(1-O*.22),n.lift*(1+O*.4),n.flat,n.stretch)}}else if(C>.012){const D=Math.min(1,C*7);f[x]=I,h(I,(.058+D*.04+t()*.01)*n.size,(.2+D*.9)*n.lift,D<.35?2+Math.floor(t()*2):1,n.flat,n.stretch)}else C>-.08&&t()<n.strays&&(A.push([x]),l=A.length-1,f[x]=I,h(I,(.026+t()*.012)*n.size,.3*n.lift,2+Math.floor(t()*2),n.flat,n.stretch))}const S=(n.fissure?[]:A).map(x=>{const C=[0,0,0];for(const D of x){const E=f[D];C[0]+=E[0],C[1]+=E[1],C[2]+=E[2]}const R=zr(C),L=Math.acos(Math.min(1,Math.min(...x.map(D=>Qt(f[D],R))))),I=1+n.float-Math.min(.5,Math.max(.06,L*1.1));return[R[0]*I,R[1]*I,R[2]*I]}),v=new io(new Float32Array(o.length*4),4);for(let x=0;x<o.length;x++){const C=S[a[x]];C?v.setXYZW(x,C[0],C[1],C[2],1):v.setXYZW(x,0,0,0,0)}return{matrices:o,mass:v}}const dR=new fo(1,48,32),fR=900,mc=500;function pR(){const n=fr(4242),e=[],t=[];for(let o=0;o<fR;o++){const a=n()*2-1,l=n()*Math.PI*2,c=Math.sqrt(1-a*a);e.push(Math.cos(l)*c*mc,a*mc,Math.sin(l)*c*mc);const h=n();t.push(h<.8?0:h<.96?1:2)}const i=new Wt;i.setAttribute("position",new ut(e,3)),i.setAttribute("aShade",new ut(t,1));const s=new Xt({vertexShader:qA,fragmentShader:YA,depthWrite:!1,uniforms:{uRamp:{value:Je(xe.world.stars,3)}}}),r=new cu(i,s);return r.renderOrder=-1,r.frustumCulled=!1,r}class mR{scene=new _h;camera=new On(lo,Ha,rr,Sv);planets;fleet=new B0;beacons=new nT;crew=new z0;debris=new iR;debrisSelected=null;starfield=pR();starMat;star;moonlets;moonletFog;fog=null;fogEvents=[];fogDirty=!0;disposables=[];depth;current;get model(){return this.current}constructor(e){if(this.current=e,this.depth=td(e),this.scene.add(this.starfield),this.scene.add(this.fleet.group),this.scene.add(this.beacons.points),this.scene.add(this.crew.group),this.scene.add(this.debris.group),this.disposables.push(this.starfield.geometry,this.starfield.material),this.starMat=ys(OA,{uDisc:{value:Je(xe.world.starDisc,5)},uCorona:{value:Je(xe.world.starCorona,2)},uChurn:{value:new Be(1,0)},uSpin:{value:new Be(1,0)}},{side:Ft}),this.star=new Ut(dR,this.starMat),this.star.scale.setScalar(e.star.radius*xi.span),this.scene.add(this.star),this.disposables.push(this.starMat),e.star.moonlets.length>0){const t=A0(xe.world.moonBody),i=e.star.moonlets[0].orbit,s=$0.clone();this.moonletFog=G0(e.star.moonlets.length),s.setAttribute("aFog",this.moonletFog),this.moonlets=T0(t,e.star.moonlets.length,i+Br,s),this.scene.add(this.moonlets),this.disposables.push(t,s,this.moonlets)}else this.moonlets=null,this.moonletFog=null;this.planets=e.planets.map(t=>{const i=hR(t);return this.scene.add(i.root),i})}setCrew(e){this.crew.set(e),this.refit()}startExtras(){return[...x_(this.model,this.crew.spec),...D_(this.model)]}refit(){this.depth=td(this.model,Va(this.model,this.startExtras()))}setDebris(e){this.debris.set(e);const t=I_(this.current,e.map(i=>i.piece.home));t!==this.current&&(this.current=t,this.refit())}fileIds(){return[...this.model.planets.flatMap(e=>[...e.surface.settlements.map(t=>t.fileId),...e.moons.map(t=>t.fileId)]),...this.model.star.moonlets.map(e=>e.fileId)]}setFog(e,t){this.fog=e,this.fogEvents=t,this.fogDirty=!0}poseFog(e){if(!this.fogDirty&&this.fogEvents.length===0)return;const t=Ra(this.fog),i=new Map(this.fogEvents.map(r=>[r.fileId,r])),s=r=>Cx(t(r),i.get(r),e);for(const r of this.planets){const o=r.model.moons.map(a=>a.fileId);r.fog.set(r.fog.plan.fileIds.map(s),Ix(r.fog.plan,i,o,Hh(this.fog,r.model.dirId)?.fogged??null,e)),r.moonFog&&np(r.moonFog,o.map(s))}this.moonletFog&&np(this.moonletFog,this.model.star.moonlets.map(r=>s(r.fileId))),this.fogDirty=!1}centres(e){return this.model.planets.map(t=>si(t,e))}spheres(e){return this.model.planets.map(t=>({centre:si(t,e),radius:t.radius}))}smallBodies(e){return[...this.model.planets.flatMap(i=>i.moons.map(s=>({centre:en(si(i,e),Ga(s,e)),radius:oo}))),...this.model.star.moonlets.map(i=>({centre:Yu(i,e),radius:Br}))]}pose(e,t,i){const s=t.target,r=Pi(t.yaw,t.pitch),o=Rt(r.back,t.dist);this.camera.position.set(o[0],o[1],o[2]),this.camera.up.set(0,1,0),this.camera.fov=bt(t),this.camera.lookAt(0,0,0),this.camera.updateMatrixWorld(!0),Xn.uEye.value.set(o[0],o[1],o[2]),Xn.uDepthStretch.value.set(this.depth.squeeze,this.depth.shift),Xn.uLight.value.set(...en(en(Rt(r.right,_a.x),Rt(r.up,_a.y)),Rt(r.back,_a.z))).normalize(),this.starfield.position.copy(this.camera.position),this.poseFog(e);const a=ln([0,0,0],s);this.star.position.set(a[0],a[1],a[2]);const l=this.centres(e);this.planets.forEach((u,d)=>{const f=l[d],p=Vt(t,f);u.update(e,ln(f,s),p?Pn(u.model.radius,p.depth,bt(t))*(i/2):0)}),this.fleet.pose(this.model,e,bt(t),i,s),this.crew.pose(this.model,e,s),this.debris.pose(this.model,e,i,s,this.debrisSelected),this.beacons.pose(this.model,e,i,s);const c=Ei(e,qi.starChurn),h=Ei(e,qi.starSpin);this.starMat.uniforms.uChurn.value.set(Math.cos(c),Math.sin(c)),this.starMat.uniforms.uSpin.value.set(Math.cos(h),Math.sin(h)),this.moonlets&&(this.moonlets.position.set(a[0],a[1],a[2]),R0(this.moonlets,this.model.star.moonlets.map(u=>Yu(u,e)),Br))}dispose(){this.fleet.dispose(),this.crew.dispose(),this.debris.dispose(),this.beacons.dispose();for(const e of this.planets)e.dispose();for(const e of this.disposables)e.dispose()}}const gR=.015,ra=50,vR=8,gc=3,ap=48,xR=NT.map(n=>n===null?null:[1,3,5].map(e=>parseInt(n.slice(e,e+2),16))),_R=.015,Ks=(n,e)=>I0(n.model.star.radius,e),vc=(n,e)=>M_(n.model,n.crew.spec,e);class MR{pass;labels;system=null;fogs=new Fx;lastFrame=0;reduced=!1;onHomeMoved;onFog;drones=[];dronesHead=null;layoutHead=null;selectedDrone=null;crewSeats=[];crewHead=null;crewExtra=0;crewCalls=0;selectedPerson=null;selectedName="";debris=new tM;beaconView=null;beaconHead=null;coView=null;coHead=null;coIndex=null;focusFile=null;focusSince=0;arrows=[];depthFade=!0;showHelp=!0;showInfo=!0;covered=()=>[];constructor(e,t){this.pass=new YT(e),this.labels=new pM(t)}get model(){return this.system?.model??null}get beacons(){const e=this.system?.model;return e&&this.beaconView&&this.beaconHead===this.layoutHead?sl(this.beaconView,e):null}get fog(){return this.fogs.fog}get fogChange(){return this.fogs.change}get fogNotice(){return this.fogs.fog?null:this.fogs.mismatch?"the fog and the layout come from different scans":"no fog view"}set reducedMotion(e){this.reduced=e,e&&this.fogs.settle()&&this.pushFog(),e&&this.debris.settle(this.system,this.layoutHead)}fogTicket(){return this.fogs.ticket()}applyFog(e,t){return this.applyWith(e,t,!this.reduced)}applyWith(e,t,i){return this.fogs.apply(e,t,this.system?.fileIds()??[],this.lastFrame,i)?(this.pushFog(),this.onFog?.(this.fogs.fog),!0):!1}pushFog(){this.system?.setFog(this.fogs.fog,this.fogs.events)}async load(e,t=null,i={}){const s=i.ticket??this.fogTicket(),r=i.animate!==!1&&!this.reduced,o=new mR(Bg(e));try{o.fleet.set(this.dronesHead===e.source.head?this.drones:[]),o.setCrew(this.crewHead===e.source.head?this.crewSeats:[]),o.beacons.set(this.beaconHead===e.source.head?sl(this.beaconView,o.model).spots:[]),this.debris.attach(o,e.source.head),o.pose(0,Va(o.model),this.pass.height),this.pass.takeShaderErrors(),o.scene.traverse(c=>{c.visible=!0}),await this.pass.renderer.compileAsync(o.scene,o.camera),this.pass.compileOverlay();for(const c of this.pass.renderer.info.programs??[])c.getUniforms();const l=this.pass.takeShaderErrors();if(l.length>0)throw new Mt("The view could not compile its shaders.",l)}catch(l){throw o.dispose(),l}this.system?.dispose(),this.system=o,this.layoutHead=e.source.head,this.coIndex=this.coView&&this.coHead===this.layoutHead?Xf(this.coView,o.model):null;const a=this.fogs.setLayout(e.source.head,r);this.pushFog(),!this.applyWith(t,s,r)&&a&&this.onFog?.(null)}async setDrones(e,t){const i=this.system;if(!i)return this.drones=e,this.dronesHead=t,!0;if(t!==this.layoutHead)return!1;const s=new B0;try{if(e.length>0){s.set(e),this.pass.takeShaderErrors(),s.group.traverse(o=>{o.visible=!0}),await this.pass.renderer.compileAsync(s.group,i.camera);for(const o of this.pass.renderer.info.programs??[])o.getUniforms();const r=this.pass.takeShaderErrors();if(r.length>0)throw new Mt("The view could not compile the drone shader.",r)}if(this.system!==i||t!==this.layoutHead)return!1;i.fleet.set(e)}finally{s.dispose()}return this.drones=e,this.dronesHead=t,!0}async setCrew(e,t,i){const s=this.system,r=++this.crewCalls;if(!s)return this.crewSeats=e,this.crewExtra=t,this.crewHead=i,!0;if(i!==this.layoutHead)return!1;const o=new z0;try{if(e.length>0){o.set(e),o.pose(s.model,this.lastFrame),this.pass.takeShaderErrors(),o.group.traverse(l=>{l.visible=!0}),await this.pass.renderer.compileAsync(o.group,s.camera);for(const l of this.pass.renderer.info.programs??[])l.getUniforms();const a=this.pass.takeShaderErrors();if(a.length>0)throw new Mt("The view could not compile the crew's ship.",a)}if(this.system!==s||i!==this.layoutHead||r!==this.crewCalls)return!1;s.setCrew(e)}finally{o.dispose()}return this.crewSeats=e,this.crewExtra=t,this.crewHead=i,!0}setDebris(e,t,i={}){const s=this.system?.model,r=this.debris.set(this.system,this.layoutHead,e,t,this.lastFrame,i.animate!==!1&&!this.reduced);return r&&this.system&&this.system.model!==s&&this.onHomeMoved?.(),r}setBeacons(e,t){const i=this.system;return i&&t!==this.layoutHead?!1:(this.beaconView=e,this.beaconHead=t,i?.beacons.set(sl(e,i.model).spots),!0)}setCoChange(e,t){const i=this.system;return i&&t!==this.layoutHead?!1:(this.coView=e,this.coHead=t,this.coIndex=i&&e?Xf(e,i.model):null,!0)}coChangeLines(e){const t=this.system?.model;return t?xT(this.coIndex,t,this.focusOf(e),this.coView?.dismissed??0):[]}arrowAt(e,t){const i=this.pass.canvas.getBoundingClientRect();if(i.width===0||i.height===0)return null;const s=e*(this.pass.canvas.width/i.width),r=t*(this.pass.canvas.height/i.height);return this.arrows.find(o=>s>=o.box.x&&s<o.box.x+o.box.w&&r>=o.box.y&&r<o.box.y+o.box.h)?.body??null}focusOf(e){return mT(this.coIndex,e,this.focusFile)}resize(e,t,i,s){this.pass.resize(e,Math.floor(t*s),Math.floor(i*s),s);const r=this.pass.canvas;this.labels.resize(r.width,r.height,r.style.width,r.style.height,this.pass.scale)}infoEnd(e){const t=this.system?.model;if(!t)return 0;const i=this.labels.px;return 2*i+Dc(t,e,this.fogs.fog,this.beacons).length*Ic(i)}draw(e,t,i){const s=this.system;if(!s)throw new Error("nothing loaded");Xn.uDepthOn.value=this.depthFade,this.lastFrame=e,this.fogs.prune(e)&&this.pushFog(),this.debris.prepare(s,this.layoutHead,e)&&this.onHomeMoved?.(),s.pose(e,t,this.pass.height);const r=this.pass.scale,o=this.labels.px,a=WT({model:s.model,index:this.coIndex,focus:this.focusOf(i),frame:e,pose:t,W:this.pass.width,H:this.pass.height,textW:d=>Yi(d)*o/r}),l=this.labelsFor(s,e,t,i,a),c=l.map(d=>{const f=Co(d,o);return{x:f.x/r,y:f.y/r,w:f.w/r,h:f.h/r}}),h=Math.max(0,e-this.focusSince)/Ct,u=this.pass.render(s.scene,s.camera,d=>{const f=qT(a,{pixels:d,W:this.pass.width,H:this.pass.height,labels:c,since:h,reduced:this.reduced,frame:e});if(!f)return null;const p=new Uint8Array(f.length*4);return f.forEach((_,m)=>{const g=xR[_];g&&(p.set(g,4*m),p[4*m+3]=255)}),p});return this.labels.draw(l),u}labelsFor(e,t,i,s,r){const o=this.pass.canvas.width,a=this.pass.canvas.height,l=this.labels.px,c=Ic(l),{ink:h,accent:u,dim:d}=ht,f=[],p=this.beacons,_=this.covered();this.showInfo&&Dc(e.model,s,this.fogs.fog,p).forEach((v,x)=>f.push({text:v,x:2*l,y:2*l+x*c,align:"left",colour:x===0&&s!==null?u:h})),this.showHelp&&f.push({text:SM,x:2*l,y:a-c,align:"left",colour:d}),f.push(...this.clear(this.noteLabels(e,t,i,s,p,a,c),_,o,a));const m=this.droneLabels(e,t,i,o,a,2*l,vR).map(v=>this.clear([v],_,o,a)[0]),g=$f(i,e.spheres(t),Ks(e,t),o,a,2*l,ra-f.length-m.length),M=this.coLabels(e,i,r,g,o,a,l,c,_),T=new Set([s,...r.lines.map(v=>v.body)]),y=ra-f.length-m.length-M.length;g.forEach((v,x)=>{(x<y||T.has(v.i))&&f.push({text:e.model.planets[v.i].path,x:v.x,y:v.y,align:"centre",colour:v.i===s?u:h})});const A=v=>({text:v.text,x:v.x,y:v.y,align:v.align,colour:v.colour});f.push(...M.slice(0,Math.max(0,ra-f.length-m.length)).map(A),...m),f.push(...this.crewLabels(e,t,i,o,a,l).map(v=>this.clear([v],_,o,a)[0])),f.push(...this.debris.labels(e,t,i,o,a,l).slice(0,Math.max(0,ra-f.length)).map(v=>this.clear([v],_,o,a)[0]));const S=this.pass.scale;return this.arrows=r.arrows.map((v,x)=>{const C={x:v.box.x*S,y:v.box.y*S,w:v.box.w*S,h:v.box.h*S},R=M.find(E=>E.arrow===x),L=R?Co(R,l):C,I=Math.min(C.x,L.x),D=Math.min(C.y,L.y);return{body:v.body,box:{x:I-l,y:D-l,w:Math.max(C.x+C.w,L.x+L.w)-I+2*l,h:Math.max(C.y+C.h,L.y+L.h)-D+2*l}}}),f}coLabels(e,t,i,s,r,o,a,l,c){if(!this.coIndex)return[];const{ink:h,dim:u,accent:d}=ht,f=this.pass.scale,p=[],_=y=>{if(y>=0){const S=s.find(v=>v.i===y);return S?{x:S.x,y:S.y+l}:null}const A=Vt(t,[0,0,0]);return A?{x:(A.x+1)/2*r,y:(1-A.y)/2*o+Pn(e.model.star.radius,A.depth,bt(t))*(o/2)+2*a}:null},m=(y,A)=>{y&&A.forEach(([S,v],x)=>p.push({text:S,x:y.x,y:y.y+x*l,align:"centre",colour:v}))},g=i.focus,M=g?.file?this.coIndex.files.get(g.file):void 0;if(g){const y=M&&M.spot?.body===g.planet?[[na(M.path),d],...i.named.map(A=>[`with ${na(A.path)}`,u])]:[];if(i.tests&&y.push(["tests usually change with this",u]),m(_(g.planet),y),i.byFile)for(const A of i.lines)i.arrows.some(S=>S.body===A.body)||m(_(A.body),A.files.map(S=>[na(S.path),u]))}i.arrows.forEach((y,A)=>{const S=i.byFile?`${na(y.files[0].path)}${y.files.length>1?` +${y.files.length-1}`:""}`:y.body<0?"the star":e.model.planets[y.body].path,v=Yi(S)*a,[x,C,R,L]=[y.box.x*f,y.box.y*f,y.box.w*f,y.box.h*f],I=C+L/2-(l-2*a)/2,D=y.edge==="left"?{x:x+R+2*a,y:I}:y.edge==="right"?{x:x-2*a-v,y:I}:y.edge==="top"?{x:Math.min(Math.max(x+R/2-v/2,2*a),r-v-2*a),y:C+L+2*a}:{x:Math.min(Math.max(x+R/2-v/2,2*a),r-v-2*a),y:C-l};p.push({text:S,x:D.x,y:D.y,align:"left",colour:u,arrow:A})});const T=[];for(const y of i.flags){if(!y.show)continue;const A=(y.box.y+y.box.h/2)*f,S=A-y.text.length*l/2+a,v=y.text.map((I,D)=>{const E=y.right?(y.box.x+y.box.w+2)*f:(y.box.x-2)*f-Yi(I)*a;return{text:I,x:E,y:S+D*l,align:"left",colour:D%2===0&&D<y.text.length-y.text.length%2?h:u}}),x=this.clear(v,[...c,...T],r,o),C=x.map(I=>Co(I,a)),R=Math.min(...C.map(I=>I.x)),L=Math.min(...C.map(I=>I.y));T.push({x:R,y:L,w:Math.max(...C.map(I=>I.x+I.w))-R,h:Math.max(...C.map(I=>I.y+I.h))-L}),p.push(...x)}return p}noteLabels(e,t,i,s,r,o,a){const l=ym(r,s),c=r?.spots.find(m=>m.planet===(s??-1));if(l.length===0||!c)return[];const h=Sp(e.model,c,t),u=Vt(i,h.centre);if(!u)return[];const d=(u.x+1)/2*this.pass.canvas.width,f=(1-u.y)/2*o-Pn(h.radius,u.depth,bt(i))*(o/2)-(Ba.gap+Ba.size+1)*this.pass.scale,p=m=>[...m].length>ap?`${[...m].slice(0,ap-3).join("")}...`:m,_=l.slice(0,gc).map(p);return l.length>gc&&_.push(`+${l.length-gc} more`),_.map((m,g)=>({text:m,x:d,y:f-(g+1)*a,align:"centre",colour:g===0?ht.ink:ht.dim}))}clear(e,t,i,s){if(e.length===0)return e;const r=this.labels.px,o=e.map(d=>Co(d,r)),a=Math.min(...o.map(d=>d.x)),l=Math.min(...o.map(d=>d.y)),c={x:a,y:l,w:Math.max(...o.map(d=>d.x+d.w))-a,h:Math.max(...o.map(d=>d.y+d.h))-l},{dx:h,dy:u}=uT(c,t,i,s,2*r);return e.map(d=>({...d,x:d.x+h,y:d.y+u}))}droneLabels(e,t,i,s,r,o,a){const l=e.fleet.entries;if(!l.some(p=>p.label!==null||p.key===this.selectedDrone))return[];const c=e.fleet.spheres(e.model,t),h=l.flatMap((p,_)=>c[_]&&(p.label!==null||p.key===this.selectedDrone)?[_]:[]),u=h.map(p=>c[p]),d=[...e.spheres(t),...Ks(e,t)],f=p=>l[h[p.i]].key===this.selectedDrone;return Wv($f(i,u,d,s,r,o,u.length),f,a).map(p=>{const _=l[h[p.i]],m=_.key===this.selectedDrone;return{text:m?_.selectedLabel:_.label,x:p.x,y:p.y,align:"centre",colour:m?ht.accent:ht.ink}})}crewLabels(e,t,i,s,r,o){const a=e.crew.spec;if(!a)return[];const l=Es(e.model,t),c=Ln(t)*Ci,h=[],u=(p,_,m,g)=>{const M=Vt(i,p);if(!M)return;const T=Pn(_,M.depth,bt(i))*(r/2);h.push({text:m,x:(M.x+1)/2*s,y:(1-M.y)/2*r+T+2*o,align:"centre",colour:g})},d=e.crew.riders.find(p=>p.rider.person===this.selectedPerson);if(d&&this.selectedName){const p=Cc(a,l,c)[d.seat];p&&u(p.centre,p.radius,this.selectedName,ht.accent)}const f=this.crewExtra>0?__(e.model,a,t,i,s,r):null;return f&&h.push({text:`+${this.crewExtra} crew`,x:f.x,y:f.y+2*o,align:"centre",colour:ht.ink}),h}homePose(e=0){const t=this.system;return t?Ev(t.model,e,t.startExtras()):null}get crewSpec(){return this.system?.crew.spec??null}crewSeat(e){return this.system?.crew.riders.find(t=>t.rider.person===e)?.seat??null}pickCrewAt(e,t,i,s){const r=this.system,o=r?.crew.spec;if(!r||!o||r.crew.riders.length===0)return null;const a=this.pass.canvas.getBoundingClientRect(),l={x:e/a.width*2-1,y:1-t/a.height*2},c=Cc(o,Es(r.model,s),Ln(s)*Ci),h=Ji(i),u=r.crew.riders.filter(p=>{const _=c[p.seat];return _!==void 0&&Qt(_.normal,ln(h,_.centre))>0}),d=u.map(p=>({centre:c[p.seat].centre,radius:c[p.seat].radius})),f=er(i,l,d,[...Ks(r,s),...r.spheres(s),...r.smallBodies(s)],_R);return f===null?null:u[f].rider.person}pickAt(e,t,i,s){const r=this.system;if(!r)return null;const o=this.pass.canvas.getBoundingClientRect(),a={x:e/o.width*2-1,y:1-t/o.height*2};return er(i,a,r.spheres(s),[...Ks(r,s),...vc(r,s)])}pickDroneAt(e,t,i,s){const r=this.system;if(!r||r.fleet.entries.length===0)return null;const o=this.pass.canvas.getBoundingClientRect(),a={x:e/o.width*2-1,y:1-t/o.height*2},l=r.fleet.spheres(r.model,s),c=l.flatMap((u,d)=>u?[d]:[]),h=er(i,a,c.map(u=>l[u]),[...Ks(r,s),...r.spheres(s),...r.smallBodies(s),...vc(r,s)],gR);return h===null?null:r.fleet.entries[c[h]].key}debrisPiece(e){return this.system?.debris.entries.find(t=>t.piece.id===e&&t.sweep===null)?.piece??null}pickDebrisAt(e,t,i,s){const r=this.system;if(!r||r.debris.entries.length===0)return null;const o=this.pass.canvas.getBoundingClientRect(),a={x:e/o.width*2-1,y:1-t/o.height*2};return this.debris.pickAt(r,i,a,s,[...Ks(r,s),...r.spheres(s),...r.smallBodies(s),...vc(r,s)])}focusTarget(e,t){return this.system?.spheres(t)[e]??null}pixels(){return this.pass.pixels()}}const yR=.8;class SR extends MR{homePose(e=0){const t=super.homePose(e);return t&&{...t,dist:t.dist*yR}}}const bR=()=>({w:innerWidth,h:innerHeight,dpr:devicePixelRatio||1}),wR=n=>n instanceof Mt?n:new Mt("The demo hit an internal error.",[n instanceof Error?n.message:String(n)]);async function ER(n){const e=l=>l.then(c=>c,()=>null),[t,i,s,r,o,a]=await Promise.all([n.layout(),e(n.fog()),e(n.drones()),e(n.crew()),e(n.beacons()),e(n.cochange())]);return{layout:t,fog:i,drones:s,crew:r,beacons:o,cochange:a}}async function AR(){bh();const n=rT(),e=new jM;let t;try{t=new SR(Oe("view"),Oe("labels"))}catch(d){Oe("demo-title").hidden=!0,e.error("The demo could not start.",[`WebGL 2 isn't available in this browser, so the 3D view can't run (${d instanceof Error?d.message:String(d)}).`]);return}let i;try{i=oy(await ry("/qodo-2026/data/",location.origin))}catch(d){Oe("demo-title").hidden=!0,e.error("The demo data could not load.",[d instanceof Error?d.message:String(d)]);return}t.showInfo=!1;const s=Kv(t,bR);let r=null;const o=async()=>{r&&(await s.load(r),await s.renderFrame(0))};try{r=await ER(i),await s.ready,await o()}catch(d){const f=wR(d);Oe("demo-title").hidden=!0,e.error(f.title,f.detail);return}let a=Promise.resolve();const l=()=>{a=a.then(o,o)};addEventListener("resize",l),await n,removeEventListener("resize",l),await a.catch(()=>{}),r=null,t.showHelp=!0,t.showInfo=!0,Oe("stage").inert=!1;const c=new lT;c.release=()=>t.pass.canvas.focus({preventScroll:!0});let h=devicePixelRatio||1;addEventListener("resize",()=>{(devicePixelRatio||1)!==h&&(h=devicePixelRatio||1,bh(),c.rescale())}),e.show();const u=Oe("hud");new ResizeObserver(()=>document.documentElement.style.setProperty("--hud-bottom",`${Math.ceil(u.getBoundingClientRect().bottom)}px`)).observe(u),cT(),await JM(t,e,i),c.open()}AR();

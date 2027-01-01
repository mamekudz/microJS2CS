export const sources={
javascript:`function Make()/*#nummap*/{const /*#nummap*/m=new Map();m.set(-0,10).set(2,20).set(0/0,30).set(0,40);return m;}
function Keys(/*#nummap*/m)/*#double[]*/{return Array.from(m.keys());}
function Values(/*#nummap*/m)/*#double[]*/{return Array.from(m.values());}
function Read(/*#nummap*/m,/*#double*/k)/*#double*/{return m.get(k)??99;}
function Lazy(/*#nummap*/m)/*#double*/{let /*#double*/n=0;const /*#double*/v=m.get(0)??++n;return v+n;}
function Order(/*#nummap*/m)/*#double*/{let /*#double*/n=0;const /*#double*/v=m.get(n++)??++n;return v+n;}
function NaNValue(/*#nummap*/m)/*#double*/{m.set(7,0/0);return m.get(7)??99;}
function ZeroValue(/*#nummap*/m)/*#double*/{m.set(1,0);return m.get(1)??99;}
function Modify(/*#nummap*/m)/*#bool*/{const /*#nummap*/a=m;const /*#bool*/deleted=a.delete(2);a.set(2,25);return deleted&&a===m&&a.set(4,5)===m;}
function Counter(/*#nummap*/m)/*#numfn0*/{return ()=>m.set(9,(m.get(9)??0)+1).size;}
function Clear(/*#nummap*/m)/*#double*/{m.clear();return m.size;}
function SetMake()/*#numset*/{const /*#numset*/s=new Set([-0,0,2,0/0,0/0]);return s;}
function SetKeys(/*#numset*/s)/*#double[]*/{return Array.from(s.values());}
function SetEdit(/*#numset*/s)/*#bool*/{const /*#bool*/ok=s.has(0/0)&&s.has(0);const /*#bool*/removed=s.delete(2);return ok&&removed&&s.add(2)===s&&s!==new Set();}
function SetClear(/*#numset*/s)/*#double*/{s.clear();return s.size;}`,
typescript:`export function Make():Map<number,number>{const m=new Map<number,number>();m.set(-0,10).set(2,20).set(0/0,30).set(0,40);return m;}
export function Keys(m:Map<number,number>):number[]{return Array.from(m.keys());}
export function Values(m:Map<number,number>):number[]{return Array.from(m.values());}
export function Read(m:Map<number,number>,k:number):number{return m.get(k)??99;}
export function Lazy(m:Map<number,number>):number{let n=0;const v=m.get(0)??++n;return v+n;}
export function Order(m:Map<number,number>):number{let n=0;const v=m.get(n++)??++n;return v+n;}
export function NaNValue(m:Map<number,number>):number{m.set(7,0/0);return m.get(7)??99;}
export function ZeroValue(m:Map<number,number>):number{m.set(1,0);return m.get(1)??99;}
export function Modify(m:Map<number,number>):boolean{const a=m;const deleted=a.delete(2);a.set(2,25);return deleted&&a===m&&a.set(4,5)===m;}
export function Counter(m:Map<number,number>):()=>number{return ()=>m.set(9,(m.get(9)??0)+1).size;}
export function Clear(m:Map<number,number>):number{m.clear();return m.size;}
export function SetMake():Set<number>{const s=new Set<number>([-0,0,2,0/0,0/0]);return s;}
export function SetKeys(s:Set<number>):number[]{return Array.from(s.values());}
export function SetEdit(s:Set<number>):boolean{const ok=s.has(0/0)&&s.has(0);const removed=s.delete(2);return ok&&removed&&s.add(2)===s&&s!==new Set<number>();}
export function SetClear(s:Set<number>):number{s.clear();return s.size;}`
};

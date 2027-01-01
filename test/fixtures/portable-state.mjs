export const modules = {
    'source.ts': `
        import { Next, count as total, prices as data, Text as Read } from './store';
        import { second } from './other';
        import './once';
        import './once';
        import type { Price } from './types';
        const third:Price = Next();
        const width = (word:string):number => word.length;
        export function Run():number {
            const word = Read(data);
            return second*1000 + third*100 + Next()*10 + total + width(word);
        }
        export function Callbacks():number {
            const flip = (flag:boolean):boolean => !flag;
            const check = (s:string):boolean => s === "ok";
            const encode = (n:number):string => n === 5 ? "ok" : "";
            const score = (b:boolean):number => b ? 4 : 0;
            const label = (b:boolean):string => b ? "yes" : "no";
            const identity = (s:string):string => s;
            const box = { check, encode, flip, score, label, width, identity };
            return box.check(box.encode(5)) === true && box.flip(false) === true &&
                box.label(false) === "no" && box.identity("ok") === "ok" &&
                box.width("abc") === 3 && box.score(true) === 4 ? score(check(encode(5))) : 0;
        }
        export function Values():number {
            const flags = new Map<number,boolean>();
            flags.set(1,false);
            const bits=flags.values();
            const step=bits.next();
            const bit=step.value??true;
            const keys=flags.keys();
            const k1=keys.next().value??0;
            if(bit || k1!==1)return -2;
            const names = new Map<string,string>();
            names.set("a","").set("b","one");
            const absent=names.get('none');
            if(absent!==undefined || names.get('a')!=='' || flags.get(1)!==false)return -1;
            let sum=0;
            for (const word of names.values()) { sum+=word.length; }
            for (const [k,v] of names) { sum+=k.length+v.length; }
            const it=names.values();
            const first=it.next().value ?? "bad";
            names.delete("b");
            names.set("c","yes");
            const later=it.next().value ?? "bad";
            return !(flags.get(1)??true) && first==="" && later==="yes" ? sum : 0;
        }
        export function Fallback():number {
            let n=0;
            const m=new Map<string,string|null>();
            m.set("x","").set("y",null);
            const text=m.get("x")??(++n===1?"bad":"bad");
            const missing=m.get("z")??(++n===1?"ok":"bad");
            const nil=m.get("y")??(++n===2?"ok":"bad");
            return text==="" && missing==="ok" && nil==="ok" ? n : 0;
        }
        export function Identity():number {
            const m=new Map<string,object>();
            const value={id:7};
            m.set("one",value);
            const read=m.get("one")??{};
            return read===value ? 7 : 0;
        }
    `,
    'types.ts': "import { Next } from './store'; export type Price=number; export const ignored=Next();",
    'once.ts': "import { Next } from './store'; const once=Next();",
    'other.ts': `
        import { Next } from './store';
        export const second = Next();
    `,
    'store.ts': `
        export let count=0;
        export const prices=new Map<number,string>().set(1,"ok");
        export function Next():number { return ++count; }
        export function Text(map:ReadonlyMap<number,string>):string { return map.get(1)??""; }
    `
};

export const early = {
    'source.ts': "import {value} from './late'; export const seed=1; export function Seed():number{return seed;} export function Early():number{return value;}",
    'late.ts': "import {Seed} from './source'; export const value=Seed()+1;"
};

export const annotated = `
function Use(/*#strboolfn*/test, /*#valuemap*/m)/*#double*/ {
    return test(m.get(2)??"") ? 8 : 0;
}
function Annotated()/*#double*/ {
    const /*#valuemap*/m=new Map();
    m.set(2,"yes");
    return Use((/*#string*/s)=>s.length===3,m);
}`;

export const files = {
    'source.ts': `import Left, * as L from './left';
import Right, * as R from './right';
import {Tick as Step} from './left';
import Twice from './math';
import Initial, * as M from './mutable';
export class Child extends Left {
    #adjust(x:number):number{return x+10;}
    Own():number{return this.#adjust(2);}
}
export function Brand():number{return Child.Check();}
export function Run():number{
    const count=999;
    const Tick=99;
    const a=new Child();
    const b=new R.default();
    const c=new Right();
    return a.Read(1)+a.Own()+b.Read(1)+c.Read(2)+Twice(L.Tick())+R.Tick()+Step()+L.count+R['count']+M.inc()+Initial+M.n+Left.Check()+count+Tick;
}`,
    'left.ts': `export let count=0;
export function Tick():number{return ++count;}
export default class Counter {
    #base=2;
    #adjust(x:number):number{return x+this.#base;}
    private apply(x:number):number{return this.#adjust(x);}
    Read(x:number):number{return this.apply(x);}
    static #secret():number{return 6;}
    static Check():number{return this.#secret();}
}`,
    'right.ts': `export let count=10;
export function Tick():number{return ++count;}
export default class Counter {
    private static double(x:number):number{return x*2;}
    Read(x:number):number{return Counter.double(x);}
}`,
    'math.ts': `export default function(x:number):number{return x*2;}`,
    'mutable.ts': `export let n=1;
export default n;
export function inc():number{return ++n;}`
};

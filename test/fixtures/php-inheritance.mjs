export const files = {
    'source.ts': `import { Premium as Card } from './premium';
import { Account } from './base';
import {Next} from './marks';
const last=Next();
export function Order():number{return Card.Stamp()*10+last;}
export function Run():number {
    const card=new Card(4);
    const before=card.value++;
    card.value=8;
    return before*1000 + card.Read(1)*10 + card.value + Account.Count();
}
export function Own():number {return Card.Own();}
export function Brand():number {return Card.Brand();}`,
    'premium.ts': `import { Next } from './marks';
import { Account as Parent } from './base';
export class Premium extends Parent {
    #amount=5;
    static child=Next();
    static Stamp():number {return super.stamp*10 + this.child;}
    private extra:number;
    static #instances=9;
    static Own():number{return this.#instances;}
    constructor(start:number) {
        super(start*2);
        this.extra=this.#amount+1;
    }
    override get value():number {return super.value + this.#amount;}
    override set value(x:number){super.value=x-this.#amount;}
    override Read(x:number):number {return super.Read(x)+this.extra;}
}`,
    'base.ts': `import { Next as Mark } from './marks';
export class Account {
    #amount=0;
    static stamp=Mark();
    static #instances=0;
    constructor(start:number){this.#amount=start;Account.#instances++;}
    get value():number {return this.#amount;}
    set value(x:number){this.#amount=Math.max(0,x);}
    Read(x:number):number {return this.#amount+x;}
    static Brand():number {return this.#instances;}
    static Count():number{return Account.#instances;}
}`,
    'marks.ts': `let calls=0;
export function Next():number {return ++calls;}`
};

export const parent = `class MeterBase {
    #level;
    constructor(/*#double*/n=3) {this.#level=n;}
    get level()/*#double*/ {return this.#level;}
    set level(/*#double*/v) {this.#level=Math.max(0,v);}
    Read()/*#double*/ {return this.level;}
}`;

export const child = `class MeterChild extends MeterBase {
    #level=2;
    offset=super.level+1;
    constructor(/*#double*/n=4) {super(n+1);this.#level+=n;}
    get level()/*#double*/ {return super.level+this.#level;}
    set level(/*#double*/v) {super.level=v-this.#level;}
    Read()/*#double*/ {return super.Read()+this.offset;}
}`;

export const leaf = `class MeterLeaf extends MeterChild {
    #offset=10;
    Read()/*#double*/ {return super.Read()+this.#offset;}
}`;

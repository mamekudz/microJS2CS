import {files as moduleFiles} from '../test/fixtures/php-modules.mjs';
import { pathToFileURL } from 'node:url';
import { files as classFiles, parent, child, leaf as leafClass } from '../test/fixtures/php-inheritance.mjs';
import { ConvertClass } from 'gulp-mu-js2xxl';
import { PrepareClassArtifact } from 'gulp-mu-js2xxl/class';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CompileSource, CompileTypeScriptProject, PortableRuntimeSources } from 'gulp-mu-js2xxl/compiler';
import { API, ScriptTarget, ModuleKind } from 'typescript/sync';
import { createFileSystemWithLib } from 'typescript/fs';

const local = resolve('build/compiler110/php/php.exe');
const php = process.env.MU_PHP || (existsSync(local) ? local : 'php');
const run = args => execFileSync(php, ['-n', ...args], {encoding:'utf8', windowsHide:true}).trim();
console.log(run(['-v']).split('\n')[0]);
mkdirSync('build', {recursive:true});
const root = mkdtempSync(resolve('build/php-'));
const javascript = `
function ArraySum()/*#double*/ {
    const /*#double[]*/a=[2,4,6];
    const /*#nummap*/m=new Map();
    m.set(1,a[1]);
    return (m.get(1)??0)+a.length;
}
function Scale(/*#double*/n)/*#double*/ { return Math.round(n * 1.5); }
function Factorial(/*#double*/x)/*#double*/ { return x <= 1 ? 1 : x * Factorial(x - 1); }
function Price(/*#double*/x)/*#double*/ {
    if (x < 0) return 0;
    const /*#double*/total = Scale(x);
    return total > 10 ? total - 2 : total;
}
function Counter(/*#double*/x)/*#numfn*/ { return (/*#double*/n) => x += n; }
function Counts()/*#double*/ {
    const /*#numfn*/a = Counter(1);
    const /*#numfn*/b = Counter(0);
    return a(2) * 100 + b(4) * 10 + a(1);
}
function Numbers(/*#double*/n)/*#double*/ {
    return Math.max(Math.floor(n), Math.trunc(n)) + Math.min(Math.ceil(n), Math.abs(n)) + Math.sign(n);
}
function Edge(/*#double*/n)/*#double*/ { return Math.round(n); }
function Div(/*#double*/x, /*#double*/y)/*#double*/ { return x / y; }
function MinZero()/*#double*/ { return Math.min(0,-0); }
function MaxZero()/*#double*/ { return Math.max(-0,0); }
function Ceiling(/*#double*/n)/*#double*/ { return Math.ceil(n); }
function EmptyMin()/*#double*/ { return Math.min(); }
function Root(/*#double*/n)/*#double*/ { return Math.sqrt(n); }
function Equal(/*#string*/s)/*#bool*/ { return s === "01"; }
function Length()/*#double*/ { return "a😀$b".length; }
function Literal()/*#string*/ { return "a😀$b"; }
function Order(/*#double*/x)/*#double*/ { return x + ++x; }
function Lazy(/*#bool*/flag)/*#double*/ {
    let /*#double*/x = 0;
    if (flag && ++x > 0) return x;
    return x;
}`;
const typescript = `
export function Mutate():number {
    const a=[1,2,3];
    const alias=a;
    const length=a.push(4,5);
    a.unshift(0);
    const front=a.shift()??-1;
    const last=a.pop()??-1;
    const same=a.reverse();
    const part=a.slice(-3,-1);
    const more=part.concat([9],[10]);
    return same===alias && a.includes(2,-2) ? length+front+last+a.indexOf(3)+more.length+part[0] : -1;
}
export function Search():boolean {
    const a=[0/0,-0,2];
    return a.includes(0/0) && a.indexOf(0/0)===-1 && a.indexOf(0)===1 && !a.includes(2,3);
}
export function Empty():number {
    const a:number[]=[];
    return (a.pop()??7)+(a.shift()??3);
}
export function Live():number {
    const a=[1,2];
    let sum=0;
    for(const n of a){if(n===1)a.push(3);sum+=n;}
    return sum;
}
export function Reinsert():number {
    const m=new Map<number,number>();
    m.set(1,2).set(2,3).set(1,4);
    const it=m.entries();
    m.delete(1);
    m.set(1,8);
    let sum=0;
    for(const [k,v] of it)sum=sum*10+k+v;
    return sum;
}
export function MixedSet():number {
    const s=new Set<unknown>();
    const key={n:1};
    s.add(1).add("1").add(true).add(key).add(key).add(null).add(undefined);
    return s.has(key) && !s.has({n:1}) ? s.size : -1;
}
export function BooleanMap():boolean {
    const m=new Map<number,boolean>();
    m.set(1,false);
    return !(m.get(1)??true) && m.has(1) && m.delete(1) && !m.has(1);
}
export function Dense():number {
    const a=[1,2,3];
    const b=a;
    const copy=a.slice();
    const merged=copy.concat([4,5]);
    const old=b[0]++;
    a[1]+=3;
    a[3]=9;
    let sum=0;
    for(const n of merged) sum+=n;
    return a===b && a!==copy ? sum+old+a[0]+b[1]+a.length+copy[0] : -1;
}
export function Flags():boolean {
    const a=[true,false];
    const b=[...a];
    a[1]=true;
    return !b[1] && a[1] && b.length===2;
}
export function Ordered():number {
    const m=new Map<number,number>();
    m.set(1,2).set(2,3);
    const it=m.keys();
    const first=it.next().value??-1;
    m.delete(2);
    m.set(3,4);
    let sum=0;
    for(const k of it)sum+=k;
    for(const [k,v] of m.entries())sum+=k+v;
    m.clear();
    m.set(7,8);
    return it.next().done ? sum+first+m.size : -1;
}
export function Unique():number {
    const s=new Set([1,1,2,3]);
    s.delete(1);
    s.add(2).add(5);
    const snapshot=[...s];
    let sum=0;
    for(const [k,v] of s.entries())sum+=k+v;
    return sum+snapshot.length+s.size;
}
export function Keys():number {
    const m=new Map<unknown,number>();
    const a={id:1};
    const b={id:1};
    m.set(1,1).set("1",2).set(true,3).set(a,4).set(b,5);
    m.set(0/0,6).set(-0,7).set(0,8);
    return m.size+(m.get(a)??0)+(m.get("1")??0)+(m.get(0/0)??0)+(m.get(-0)??0);
}
export function Words():number {
    const m=new Map<string,string|null>();
    m.set("a","").set("b",null);
    let calls=0;
    const first=m.get("a")??(++calls===1?"bad":"bad");
    const second=m.get("b")??(++calls===1?"yes":"bad");
    const missing=m.get("c");
    return missing===undefined && first==="" && second==="yes" ? calls : -1;
}
export function Cursor():number {
    const m=new Map<string,string>();
    m.set("a","x").set("b","y");
    const it=m.values();
    const first=it.next().value??"";
    m.clear();
    m.set("b","abc");
    const rest=Array.from(it);
    return first.length+rest[0].length;
}
export function Effects():number {
    const a=[4,5];
    let i=0;
    a[i++]+=(a[0]=2);
    return a[0]+i;
}
export function Sum(n:number):number {
    let sum=0;
    for (let i=0; i<n; i++) {
        if (i===2) continue;
        if (i===6) break;
        sum+=i;
    }
    while (sum<5) sum++;
    do { sum--; } while (sum>10);
    return sum;
}
export function Apply(f:(x:number)=>number,x:number):number { return f(x); }
export function Double(x:number):number { return x*2; }
export function Reuse(x:number):number {
    const f=Double;
    return f===Double ? Apply(f,x) : -1;
}
export function Match(word:string):boolean {
    const test=(s:string):boolean=>s.length===3;
    return test(word);
}
export function Label(flag:boolean):string {
    const label=(b:boolean):string=>b?"yes":"no";
    return label(flag);
}
export function Local(x:number):number {
    let total=0;
    const add=(y:number):number=>total+=y;
    return add(x)+add(1);
}
export function Inline(x:number):number { return ((y:number)=>y+x)(2); }
export function Assign(x:number):number { x/=0; return x; }
export function Remainder(x:number):number { return x % 2; }
`;

// Only the fixed test sources above are executed as reference programs.
function referenceJs(source) {
    const api = new API({runExternalCode:false});
    const snapshot = api.createSnapshot({
        fileSystem:createFileSystemWithLib([['/input/source.ts',source]]),
        createPrograms:[{rootFiles:['/input/source.ts'],compilerOptions:{strict:true,target:ScriptTarget.ES2022,module:ModuleKind.ESNext,types:[]}}]
    });
    try {
        return snapshot.operation.createdPrograms[0].getJavaScriptEmit(['/input/source.ts']).outputFiles.get('/input/source.js').text;
    } finally { snapshot.dispose(); api.close(); }
}

const cases = {
    javascript:['ArraySum()','Factorial(6)','Price(-3)','Price(11)','Price(3)','Counts()','Numbers(-1.3)','Numbers(1.7)',
        'Edge(-0.5)','Edge(-1.5)','Edge(0.49999999999999994)','Edge(2.5)','Div(1,0)','Div(0,0)',
        'Ceiling(-0.2)','EmptyMin()','MinZero()','MaxZero()','Root(-1)','Root(9)','Equal("1")','Equal("01")','Length()','Literal()',
        'Order(2)','Lazy(false)','Lazy(true)'],
    typescript:['Mutate()','Search()','Empty()','Live()','Reinsert()','MixedSet()','BooleanMap()','Dense()','Flags()','Ordered()','Unique()','Keys()','Words()','Cursor()','Effects()','Sum(0)','Sum(12)','Reuse(8)','Match("a😀")','Match("abcd")','Label(false)','Label(true)',
        'Local(2)','Inline(4)','Assign(-3)','Remainder(-3.5)']
};
const runtime = readFileSync(PortableRuntimeSources.php,'utf8');
for (const [language, source] of Object.entries({javascript, typescript})) {
    const calls = cases[language];
    const reference = language === 'typescript' ? referenceJs(source) : source;
    const ref = await import('data:text/javascript;base64,' + Buffer.from(reference + '\nexport const answers=[' + calls.join(',') + '];').toString('base64'));
    const expected = ref.answers.map(x => Object.is(x,-0) ? '-0' : typeof x==='number' && !Number.isFinite(x) ? String(x) : x);
    const [{methods}] = CompileSource(source,{language,targets:['php']}).outputs;
    const file = join(root,language+'.php');
    const check = `
function normalizeResult(mixed $x): mixed {
    if (is_float($x)) {
        if (is_nan($x)) return 'NaN';
        if (is_infinite($x)) return $x < 0 ? '-Infinity' : 'Infinity';
        if ($x == 0 && fdiv(1.0,$x) < 0) return '-0';
    }
    return $x;
}
echo json_encode(array_map('normalizeResult', [${calls.map(c=>'mu_'+c).join(', ')}]), JSON_THROW_ON_ERROR);
`;
    writeFileSync(file, [runtime,...methods.map(m=>m.source),check].join('\n\n'));
    run(['-l',file]);
    assert.deepEqual(JSON.parse(run([file])),expected);
    console.log(language+' -> PHP: '+calls.length+' results match JavaScript');
}

const project = CompileTypeScriptProject('source.ts', {
    'source.ts': "import {Scale as Multiply} from './math'; export function Run(x:number):number{return Multiply(x);}",
    'math.ts': 'export function Scale(x:number):number{return x*3;}'
}, {targets:['php']});
const linked = join(root,'linked.php');
writeFileSync(linked,[runtime,...project.outputs[0].methods.map(m=>m.source),'echo mu_Run(7.0);'].join('\n'));
run(['-l',linked]);
assert.equal(run([linked]),'21');
console.log('TypeScript named import alias -> PHP passed');

const base = 'class Base { constructor(/*#double*/x){this.x=x;} Inc()/*#double*/{return ++this.x;} Read(/*#double*/v)/*#double*/{return this.x+v;} }';
const middle = 'class Middle extends Base { constructor(/*#double*/x){super(x);} Read(/*#double*/v)/*#double*/{return super.Read(v)+10;} }';
const leaf = 'class Leaf extends Middle {constructor(/*#double*/x,/*#bool*/ok){super(x);this.ok=ok;} Read(/*#double*/v)/*#double*/{return this.ok?super.Read(v)+super.Inc():0;} }';
const artifact = PrepareClassArtifact(leaf,{types:{x:'double',ok:'bool'}, bases:{Base:base,Middle:middle}});
const classFile=join(root,'class.php');
const program=ConvertClass(artifact,{target:'php'});
writeFileSync(classFile,[runtime,program,
    '$a=new MuClass_Leaf(2.0,true); $b=new MuClass_Leaf(8.0,false);',
    'echo json_encode([$a->mu_Read(1.0),$a->mu_Inc(),$b->mu_Read(1.0),$a->mu_Read(3.0)]);'
].join('\n'));
run(['-l',classFile]);
const expectedClass=Function(base+middle+leaf+';const a=new Leaf(2,true),b=new Leaf(8,false);return [a.Read(1),a.Inc(),b.Read(1),a.Read(3)];')();
assert.deepEqual(JSON.parse(run([classFile])),expectedClass);
console.log('PHP classes: field writes, overrides, super and instance isolation passed');

const classes = {
    javascript:'class Score { constructor(/*#double*/n){this.score=n;} Add(/*#double*/v)/*#double*/{this.score+=v;return this.score;} }',
    typescript:`export class Cart {
        items:number[];
        counts:Map<number,number>;
        constructor(data:number[], counts:Map<number,number>) { this.items=data; this.counts=counts; }
        Add(x:number):number {
            this.items.push(x);
            this.counts.set(x,(this.counts.get(x)??0)+1);
            return this.items.length+this.counts.size;
        }
    }`
};
for (const [language,source] of Object.entries(classes)) {
    const isTs=language==='typescript';
    const js=isTs?referenceJs(source):source;
    const test=isTs?'const data=[1],m=new Map(),a=new Cart(data,m);export const result=[a.Add(2),a.Add(2),data.length,m.get(2)];':
        'const a=new Score(2);export const result=[a.Add(3),a.Add(4)];';
    const oracle=await import('data:text/javascript;base64,'+Buffer.from(js+'\n'+test).toString('base64'));
    const commands=isTs?'$data=new MuArray([1.0]);$m=new MuOrdered();$a=new MuClass_Cart($data,$m);echo json_encode([$a->mu_Add(2.0),$a->mu_Add(2.0),$data->length(),$m->lookup(2.0)]);':
        '$a=new MuClass_Score(2.0);echo json_encode([$a->mu_Add(3.0),$a->mu_Add(4.0)]);';
    const file=join(root,language+'-class.php');
    const fragment=CompileSource(source,{language,targets:['php']}).outputs[0].methods[0];
    writeFileSync(file,[runtime,fragment.source,commands].join('\n'));
    run(['-l',file]);
    assert.deepEqual(JSON.parse(run([file])),oracle.result);
    console.log(language+' -> PHP class matches JavaScript');
}

const invalid = CompileSource('export function Sparse():number {const a=[1];a[3]=4;return a.length;}', {
    language:'typescript', targets:['php']
}).outputs[0].methods[0];
const sparse = join(root,'sparse.php');
writeFileSync(sparse,[runtime,invalid.source,
    'try { mu_Sparse(); } catch (RangeException $e) { echo $e->getMessage(); }'
].join('\n'));
run(['-l',sparse]);
assert.equal(run([sparse]),'Sparse array write');
console.log('PHP rejects sparse writes explicitly');

const {modules, early} = await import('../test/fixtures/portable-state.mjs');
for (const files of [modules,early]) {
    const bad=files===early;
    const methods=CompileTypeScriptProject('source.ts',files,{targets:['php']}).outputs[0].methods;
    const file=join(root,bad?'early.php':'modules.php');
    const code=methods.map(m=>m.source).join('\n');
    const test=bad?'':'echo json_encode([mu_Run(),mu_Run(),mu_Callbacks(),mu_Values(),mu_Fallback(),mu_Identity()]);';
    writeFileSync(file,[runtime,code,test].join('\n'));
    run(['-l',file]);
    if (bad) assert.throws(()=>run([file]),error=>/Uninitialized module binding/.test(error.stdout+error.stderr));
    else assert.deepEqual(JSON.parse(run([file])),[1346,1357,4,8,2,7]);
    console.log(bad?'PHP early cyclic read rejected':'PHP ordered modules, aliases and mutable state passed');
}

const meter = `export class Meter {
    static count = 0;
    static factor = 2;
    static { this.factor += 1; }
    static initial = Meter.Scale(2);
    static { Meter.factor *= 2; }
    price:number;
    reads = 0;
    writes = 0;
    tags:number[] = [];
    constructor(x:number) {
        let n = Meter.Scale(x);
        if (n < 0) n = 0;
        this.price = n;
        this.tags.push(n);
        Meter.count++;
    }
    get value():number { this.reads++; return this.price; }
    set value(x:number) { this.writes++; this.price = Math.max(0,x); }
    static get total():number { return this.count; }
    static set total(x:number) { this.count = x; }
    static Scale(n:number):number { return this.factor*n; }
    static First():number { return this.initial; }
    static ChangeTotal():number { return ++Meter.total; }
    Change(n:number):number { this.value += Meter.Scale(n); return this.price; }
    Before():number { return this.value++; }
    Set(n:number):number { return this.value = n; }
    Trace():number { return this.reads*100 + this.writes*10 + this.tags.length; }
}`;
const account = `class Account {
    static opened=0;
    balance=0;
    constructor(/*#double*/initial, /*#double*/bonus) {
        this.amount=initial+bonus;
        Account.opened++;
    }
    get amount()/*#double*/ { return this.balance; }
    set amount(/*#double*/value) { this.balance=Math.max(0,value); }
    static Count()/*#double*/ { return this.opened; }
    Increment(/*#double*/n)/*#double*/ { return this.amount+=n; }
}`;
const classProbes = [
    {source:meter, language:'typescript',
        js:`const a=new Meter(2), b=new Meter(-2);
            const values=[Meter.First(),Meter.total,a.Before(),a.Trace(),a.Change(1),a.Trace(),a.Set(-5),a.value,a.Trace(),b.value,b.Trace()];
            Meter.total=9; values.push(Meter.ChangeTotal(),Meter.total); export {values};`,
        php:`MuClass_Meter::initStatic();
            $a=new MuClass_Meter(2.0); $b=new MuClass_Meter(-2.0);
            $values=[MuClass_Meter::mu_First(),MuClass_Meter::mu_get_total(),$a->mu_Before(),$a->mu_Trace(),
                $a->mu_Change(1.0),$a->mu_Trace(),$a->mu_Set(-5.0),$a->mu_value,$a->mu_Trace(),$b->mu_value,$b->mu_Trace()];
            MuClass_Meter::mu_set_total(9.0);
            $values[]=MuClass_Meter::mu_ChangeTotal(); $values[]=MuClass_Meter::mu_get_total();`},
    {source:account,language:'javascript',
        js:`const a=new Account(3,2),b=new Account(-3,1);a.amount=8;
            export const values=[Account.Count(),a.amount,b.amount,a.Increment(-10),a.amount];`,
        php:`$a=new MuClass_Account(3.0,2.0);$b=new MuClass_Account(-3.0,1.0);$a->mu_amount=8.0;
            $values=[MuClass_Account::mu_Count(),$a->mu_amount,$b->mu_amount,$a->mu_Increment(-10.0),$a->mu_amount];`}
];
for (const {source,language,js,php:commands} of classProbes) {
    const oracle=await import('data:text/javascript;base64,'+Buffer.from((language==='typescript'?referenceJs(source):source)+'\n'+js).toString('base64'));
    const output=CompileSource(source,{language,targets:['php']}).outputs[0].methods[0].source;
    if (language==='javascript') assert.equal(output,ConvertClass(PrepareClassArtifact(source,{target:'php'}),{target:'php'}));
    const file=join(root,language+'-accessors.php');
    writeFileSync(file,[runtime,output,commands,'echo json_encode($values);'].join('\n'));
    run(['-l',file]);
    assert.deepEqual(JSON.parse(run([file])),oracle.values);
    console.log(language+' -> PHP constructors, static initialization and accessors: '+oracle.values.join(','));
}

const defaults = `export class Price {
    constructor(public base:number=5, public multiplier:number=2, public label:string="a$😀", public active:boolean=true) {
        this.base *= multiplier;
    }
    get total():number { return this.active ? this.base : 0; }
    get text():string { return this.label; }
}`;
const priceRef=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(defaults)+
    '\nexport const values=[new Price().total,new Price(3,4).total,new Price().text,new Price(2,3,"x",false).total];').toString('base64'));
const priceFile=join(root,'defaults.php');
writeFileSync(priceFile,[runtime,CompileSource(defaults,{language:'typescript',targets:['php']}).outputs[0].methods[0].source,
    'echo json_encode([(new MuClass_Price())->mu_total,(new MuClass_Price(3,4))->mu_total,(new MuClass_Price())->mu_text,(new MuClass_Price(2,3,"x",false))->mu_total]);'
].join('\n'));
run(['-l',priceFile]);
assert.deepEqual(JSON.parse(run([priceFile])),priceRef.values);
console.log('PHP scalar defaults and public parameter properties passed');

const cycle = {
    'source.ts':"import {Read as Fetch} from './other'; export let counter=3; export function Tick():number{return counter++;} export function RunCycle():number{return Fetch()+counter;}",
    'other.ts':"import {Tick} from './source'; export function Read():number{return Tick();}"
};
const linkedCycle=CompileTypeScriptProject('source.ts',cycle,{targets:['php']}).outputs[0].methods;
const cycleFile=join(root,'cycle.php');
writeFileSync(cycleFile,[runtime,...linkedCycle.map(m=>m.source),'echo json_encode([mu_RunCycle(),mu_RunCycle()]);'].join('\n'));
run(['-l',cycleFile]);
assert.deepEqual(JSON.parse(run([cycleFile])),[7,9]);
console.log('PHP cyclic graph with delayed reads passed');

const units = [
    ['javascript','let count=1; const /*#double*/ seed=++count; function NextJS()/*#double*/{return seed+(++count);}', 'NextJS'],
    ['typescript','let count=4; const seed=++count; export function NextTS():number{return seed+(++count);}', 'NextTS']
];
const unitFile=join(root,'isolated.php'), snippets=[runtime], expectedUnits=[];
for (const [language,source,name] of units) {
    const js=language==='typescript'?referenceJs(source):source;
    const values='\nexport const answers=['+name+'(),'+name+'()];';
    const oracle=await import('data:text/javascript;base64,'+Buffer.from(js+values).toString('base64'));
    expectedUnits.push(oracle.answers);
    snippets.push(...CompileSource(source,{language,targets:['php']}).outputs[0].methods.map(m=>m.source));
}
snippets.push('MuGraph_NextJS::start();echo json_encode([[mu_NextJS(),mu_NextJS()],[mu_NextTS(),mu_NextTS()]]);');
writeFileSync(unitFile,snippets.join('\n'));
run(['-l',unitFile]);
assert.deepEqual(JSON.parse(run([unitFile])),expectedUnits);
console.log('PHP separate JS/TS module scopes and once-only initialization passed');

const moduleDir=mkdtempSync(join(root,'class-modules-'));
for (const [file,source] of Object.entries(classFiles)) {
    const emitted=referenceJs(source).replace(/from (['"])(\.\/\w+)\1/g,'from "$2.mjs"');
    writeFileSync(join(moduleDir,file.replace('.ts','.mjs')),emitted);
}
const nativeModules=await import(pathToFileURL(join(moduleDir,'source.mjs')));
const values=[nativeModules.Order(),nativeModules.Run(),nativeModules.Run(),nativeModules.Own()];
assert.deepEqual(values,[123,13109,13110,9]);
assert.throws(()=>nativeModules.Brand(),TypeError);
const linkedClasses=CompileTypeScriptProject('source.ts',classFiles,{targets:['php']}).outputs[0].methods;
const graphFile=join(root,'class-modules.php');
writeFileSync(graphFile,[runtime,...linkedClasses.map(m=>m.source),`
$values=[mu_Order(),mu_Run(),mu_Run(),mu_Own()];
$denied=0;
try { mu_Brand(); } catch (TypeError $e) { $denied++; }
$card=new MuClass_Premium(1.0);
try { echo $card->muPrivate_extra; } catch (Error $e) { $denied++; }
try { echo $card->muPrivate_amount; } catch (Error $e) { $denied++; }
try { echo MuClass_Account::$muPrivateStatic_instances; } catch (Error $e) { $denied++; }
echo json_encode([$values,$denied]);
`].join('\n'));
run(['-l',graphFile]);
assert.deepEqual(JSON.parse(run([graphFile])),[values,4]);
console.log('PHP class imports, aliases, startup, private fields and access checks passed:',values);

const inherited=ConvertClass(PrepareClassArtifact(leafClass,{target:'php',bases:{MeterBase:parent,MeterChild:child}}),{target:'php'});
const hierarchy=join(root,'advanced-inheritance.php');
writeFileSync(hierarchy,[runtime,inherited,`
$a=new MuClass_MeterLeaf();$b=new MuClass_MeterLeaf(1.0);
$values=[$a->mu_Read(),$b->mu_Read()];$a->mu_level=21.0;
echo json_encode([...$values,$a->mu_Read(),$b->mu_Read()]);
`].join('\n'));
const jsValues=Function(parent+child+leafClass+`
const a=new MeterLeaf(),b=new MeterLeaf(1);
const result=[a.Read(),b.Read()];a.level=21;
return [...result,a.Read(),b.Read()];`)();
run(['-l',hierarchy]);
assert.deepEqual(JSON.parse(run([hierarchy])),jsValues);
console.log('PHP inherited accessors, private names, implicit and explicit super passed:',jsValues);

const privateDir=mkdtempSync(join(root,'private-modules-'));
for (const [file,source] of Object.entries(moduleFiles)) {
    const emitted=referenceJs(source).replace(/from (['"])(\.\/\w+)\1/g,'from "$2.mjs"');
    writeFileSync(join(privateDir,file.replace('.ts','.mjs')),emitted);
}
const oracleModules=await import(pathToFileURL(join(privateDir,'source.mjs')));
const expectedCalls=[oracleModules.Run(),oracleModules.Run()];
assert.throws(()=>oracleModules.Brand(),TypeError);
const scoped=CompileTypeScriptProject('source.ts',moduleFiles,{targets:['php']}).outputs[0].methods;
const privateFile=join(root,'private-modules.php');
writeFileSync(privateFile,[runtime,...scoped.map(m=>m.source),`
$child=new MuClass_Child();
$blocked=0;
try { mu_Brand(); } catch (TypeError $e) { $blocked++; }
try { $child->get('apply'); } catch (Error $e) { $blocked++; }
try { $child->muPrivateMethod_adjust(3.0); } catch (Error $e) { $blocked++; }
echo json_encode([[mu_Run(),mu_Run()],$blocked]);
`].join('\n'));
run(['-l',privateFile]);
assert.deepEqual(JSON.parse(run([privateFile])),[expectedCalls,3]);
console.log('PHP private methods, isolated bindings, namespace and default imports passed:',expectedCalls);

const localJS='class Safe { #plus(/*#double*/n)/*#double*/{return n+1;} Read()/*#double*/{return this.#plus(4);} }';
const localFile=join(root,'private-js.php');
writeFileSync(localFile,[runtime,CompileSource(localJS,{targets:['php']}).outputs[0].methods[0].source,
    'echo (new MuClass_Safe())->mu_Read();'].join('\n'));
run(['-l',localFile]);
assert.equal(Number(run([localFile])),Function(localJS+';return new Safe().Read();')());
console.log('PHP annotated JS private call passed');

// Compare real PHP to native ESM with mutable exports and a side-effecting selector.
const dynamicFiles={
    "source.ts": "import * as api from './lib';\nlet calls=0;\nfunction Key(): 'add'|'sub' {return ++calls===1?'add':'sub';}\nexport function Select(key:'a'|'b'):number{return api[key];}\nexport function Run():number{return api[Key()](5)+api[Key()](2)+calls+Select('b');}\nexport function Live(key:'a'|'b'){const old=api[key];api.change();return old*10+api[key];}",
    "lib.ts": "export let a=3;export let b=8;export function add(x:number){return x+a;}export function sub(x:number){return x-b;} export function change(){return ++a;}"
};
const dynamicDir=mkdtempSync(join(root,'namespace-'));
for (const [file,source] of Object.entries(dynamicFiles)) {
    writeFileSync(join(dynamicDir,file.replace('.ts','.mjs')),referenceJs(source).replace('./lib','./lib.mjs'));
}
const dynamicJs=await import(pathToFileURL(join(dynamicDir,'source.mjs')));
const dynamicExpected=[dynamicJs.Run(),dynamicJs.Live('a'),dynamicJs.Live('b')];
assert.deepEqual(dynamicExpected,[12,34,88]);
const selectedPhp=CompileTypeScriptProject('source.ts',dynamicFiles,{targets:['php']}).outputs[0].methods;
const dynamicPath=join(root,'selector.php');
writeFileSync(dynamicPath,[runtime,...selectedPhp.map(m=>m.source),`
$blocked=false;
try { mu_Select("unknown"); } catch (TypeError $e) { $blocked=true; }
echo json_encode([[mu_Run(),mu_Live('a'),mu_Live('b')],$blocked]);
`].join('\n'));
run(['-l',dynamicPath]);
assert.deepEqual(JSON.parse(run([dynamicPath])),[dynamicExpected,true]);
console.log('PHP computed namespace reads, calls, key evaluation and live values passed:',dynamicExpected);

const privateAccess=`export class Box {
 #n=1;
 get #x(){return this.#n;}
 set #x(v:number){this.#n=v;}
 private get level(){return this.#x;}
 private set level(v:number){this.#x=v;}
 static #m=2;
 static get #y(){return this.#m;}
 static set #y(v:number){this.#m=v;}
 static State(){this.#y+=1;return this.#y;}
 static #triple(x:number){return x*3;}
 static Triple(){return this.#triple;}
 #twice(x:number){return x*2;}
 private plus(x:number){return x===0?0:x+this.level;}
 Callback(){return this.#twice;}
 Bound(){return this.plus.bind(this);}
 Free(){return this.plus;}
 Read(){this.level+=2;const f=this.#twice;const g=this.plus.bind(this);return f(4)+g(2)+Box.State();}
}
export class Sub extends Box {}
export function Run(){const b=new Box();return b.Read();}`;
const accessJs=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(privateAccess)).toString('base64'));
const box=new accessJs.Box(), bound=box.Bound(), free=box.Free();
const accessExpected=[box.Read(),bound(5),free(0),box.Callback()(6),box.Callback()===new accessJs.Box().Callback(),
    bound===box.Bound(),accessJs.Box.Triple()(4)];
assert.throws(()=>free(1),TypeError);
assert.throws(()=>accessJs.Sub.State(),TypeError);
assert.throws(()=>accessJs.Sub.Triple(),TypeError);
const accessPhp=CompileSource(privateAccess,{language:'typescript',targets:['php']}).outputs[0].methods;
const accessPath=join(root,'accessors.php');
writeFileSync(accessPath,[runtime,...accessPhp.map(m=>m.source),`
$box=new MuClass_Box();
$bound=$box->mu_Bound();
$free=$box->mu_Free();
$values=[$box->mu_Read(),$bound(5),$free(0),($box->mu_Callback())(6),
    $box->mu_Callback()===(new MuClass_Box())->mu_Callback(),$bound===$box->mu_Bound(),(MuClass_Box::mu_Triple())(4)];
$blocked=0;
try { $free(1); } catch (TypeError $e) { $blocked++; }
try { MuClass_Sub::mu_State(); } catch (TypeError $e) { $blocked++; }
try { MuClass_Sub::mu_Triple(); } catch (TypeError $e) { $blocked++; }
try { $box->get('level'); } catch (Error $e) { $blocked++; }
try { $box->put('level',7.0); } catch (Error $e) { $blocked++; }
echo json_encode([$values,$blocked]);
`].join('\n'));
run(['-l',accessPath]);
assert.deepEqual(JSON.parse(run([accessPath])),[accessExpected,5]);
console.log('PHP private accessors, method identity, explicit binding and detached receivers passed:',accessExpected);

const jsVault=`class Vault {
 #n=3;
 get #value()/*#double*/{return this.#n;}
 set #value(/*#double*/x){this.#n=x;}
 #twice(/*#double*/x)/*#double*/{return x*2;}
 Callback()/*#numfn*/{return this.#twice;}
 Read()/*#double*/{this.#value+=2;const /*#numfn*/ f=this.#twice;return f(this.#value);}
}`;
const vaultPath=join(root,'vault.php');
writeFileSync(vaultPath,[runtime,CompileSource(jsVault,{targets:['php']}).outputs[0].methods[0].source,
    '$v=new MuClass_Vault();echo json_encode([$v->mu_Read(),($v->mu_Callback())(3)]);'].join('\n'));
run(['-l',vaultPath]);
assert.deepEqual(JSON.parse(run([vaultPath])),Function(jsVault+';const v=new Vault();return [v.Read(),v.Callback()(3)];')());
console.log('PHP annotated JS private accessors and callback passed');

const bindSource=`export class Box {
 #n=1;
 value=3;
 #plus(a:number,b:number){this.#n+=a;return this.#n+b;}
 #sum(a:number,b:number){return this.value+a+b;}
 Other(o:Box,x:number){return this.#plus.bind(o,x);}
 Foreign(x:number){return this.#sum.bind({value:10},x);}
 Extract(o:Box){const f=this.#plus;return f.bind(o,3);}
 Bad(){return this.#plus.bind({value:8},1);}
 Once(){let n=1;const f=this.#sum.bind({value:++n},++n);return f(1)+f(2)+n;}
 Partial(){return this.#plus.bind(this,2,3);}
 Run(){const b=new Box();const f=this.Other(b,2);const g=this.Foreign(4);const h=this.Partial();return f(1)+f(2)+g(5)+h();}
}
export function Sum(x:number,y:number){return x+y;}
export function Test(){const f=Sum.bind(null,3);const g=f.bind({},4);return g();}
export function Run(){const b=new Box();return b.Run();}`;
const bindJs=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(bindSource)).toString('base64'));
const binder=new bindJs.Box(), receiver=new bindJs.Box();
const boundOther=binder.Other(receiver,2), extracted=binder.Extract(receiver);
const bindExpected=[bindJs.Run(),bindJs.Test(),binder.Once(),boundOther(1),extracted(2),boundOther(1)];
const invalidBind=binder.Bad();
assert.throws(()=>invalidBind(3),TypeError);
const bindPath=join(root,'bind.php');
const bindPhp=CompileSource(bindSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(bindPath,[runtime,...bindPhp.map(m=>m.source),`
$a=new MuClass_Box(); $b=new MuClass_Box();
$f=$a->mu_Other($b,2); $g=$a->mu_Extract($b);
$bad=$a->mu_Bad(); $blocked=false;
try { $bad(3); } catch (TypeError $e) { $blocked=true; }
echo json_encode([[mu_Run(),mu_Test(),$a->mu_Once(),$f(1),$g(2),$f(1)],$blocked]);
`].join('\n'));
run(['-l',bindPath]);
assert.deepEqual(JSON.parse(run([bindPath])),[bindExpected,true]);
console.log('PHP arbitrary receivers, bind evaluation, extracted callbacks and partial application passed:',bindExpected);

const lazyFiles={
    "source.ts": "import {count} from './shared';\nexport function Before(){return count;}\nexport async function Run():Promise<number>{const mod=await import('./lazy');return mod.next()+count*100;}\nexport async function Again(){const {next}=await import('./lazy');return next();}\nexport async function Inline(){return (await import('./lazy')).next();}\nexport async function Side(){await import('./side');return count;}",
    "shared.ts": "export let count=0;export function inc(){return ++count;}",
    "lazy.ts": "import {inc} from './shared';import {seed} from './dep';let n=inc()+seed;export function next(){return ++n;}",
    "dep.ts": "import {inc} from './shared';export const seed=inc();",
    "side.ts": "import {inc} from './shared';export class Side {static value=inc();}"
};
const lazyDir=mkdtempSync(join(root,'lazy-'));
for (const [file,source] of Object.entries(lazyFiles)) {
    const js=referenceJs(source).replace(/(['"])(\.\/\w+)\1/g,'"$2.mjs"');
    writeFileSync(join(lazyDir,file.replace('.ts','.mjs')),js);
}
const lazyJs=await import(pathToFileURL(join(lazyDir,'source.mjs')));
const lazyExpected=[lazyJs.Before(),await lazyJs.Run(),await lazyJs.Again(),await lazyJs.Inline(),await lazyJs.Side(),await lazyJs.Side(),await lazyJs.Run()];
assert.deepEqual(lazyExpected,[0,204,5,6,3,3,307]);
const lazyPhp=CompileTypeScriptProject('source.ts',lazyFiles,{targets:['php']}).outputs[0].methods;
const lazyPath=join(root,'lazy.php');
writeFileSync(lazyPath,[runtime,...lazyPhp.map(m=>m.source),
    'echo json_encode([mu_Before(),MuPromise::await(mu_Run()),MuPromise::await(mu_Again()),MuPromise::await(mu_Inline()),MuPromise::await(mu_Side()),MuPromise::await(mu_Side()),MuPromise::await(mu_Run())]);'].join('\n'));
run(['-l',lazyPath]);
assert.deepEqual(JSON.parse(run([lazyPath])),lazyExpected);
console.log('PHP deferred imports, transitive startup, static fields and repeat access passed:',lazyExpected);

const failedFiles={
    "source.ts": "import {count} from './counter';\nexport function State(){return count;}\nexport async function Run(){const m=await import('./bad');return m.result;}",
    "counter.ts": "export let count=0;export function inc(){return ++count;}",
    "bad.ts": "import {inc} from './counter';export const mark=inc();export const result=Read();function Read():number{return later;}const later=2;"
};
const failedDir=mkdtempSync(join(root,'failed-'));
for (const [file,source] of Object.entries(failedFiles)) {
    const js=referenceJs(source).replace(/(['"])(\.\/\w+)\1/g,'"$2.mjs"');
    writeFileSync(join(failedDir,file.replace('.ts','.mjs')),js);
}
const failedJs=await import(pathToFileURL(join(failedDir,'source.mjs')));
for (let i=0;i<2;i++) await assert.rejects(failedJs.Run(),ReferenceError);
assert.equal(failedJs.State(),1);
const failedPhp=CompileTypeScriptProject('source.ts',failedFiles,{targets:['php']}).outputs[0].methods;
const failedPath=join(root,'failed.php');
writeFileSync(failedPath,[runtime,...failedPhp.map(m=>m.source),`
$errors=[];
for ($i=0;$i<2;$i++) {
    try { MuPromise::await(mu_Run()); } catch (Error $e) { $errors[]=$e->getMessage(); }
}
echo json_encode([mu_State(),$errors]);
`].join('\n'));
run(['-l',failedPath]);
assert.deepEqual(JSON.parse(run([failedPath])),[1,Array(2).fill('Uninitialized module binding')]);
console.log('PHP failed dynamic import cached without repeated side effects');

const jsBind='function Add(/*#double*/a,/*#double*/b)/*#double*/{return a+b;} function Run()/*#double*/{const /*#numfn*/f=Add.bind(null,2);return f(5);}';
const jsBindPath=join(root,'partial-js.php');
writeFileSync(jsBindPath,[runtime,...CompileSource(jsBind,{targets:['php']}).outputs[0].methods.map(m=>m.source),'echo mu_Run();'].join('\n'));
run(['-l',jsBindPath]);
assert.equal(Number(run([jsBindPath])),Function(jsBind+';return Run();')());
console.log('PHP annotated JavaScript partial application passed');

const promiseSource=`export async function Run():Promise<number>{
 let trace=0;
 const first=new Promise<number>((resolve,reject)=>{trace=1;resolve(2);reject(7);});
 const follow=first.then(x=>{trace=trace*10+3;return Promise.resolve(x+1);});
 trace=trace*10+2;
 const [a,b]=await Promise.all([follow,Promise.resolve(4)]);
 const c=await Promise.reject(5).catch(e=>e+1).finally(()=>{trace=trace*10+4;});
 const winner=await Promise.race([Promise.resolve(7),Promise.resolve(8)]);
 const other=await Promise.any([Promise.reject(3),Promise.resolve(9)]);
 const settled=await Promise.allSettled([Promise.reject(4),first]);
 let error=0;
 try {await Promise.reject(10);} catch(e){error=10;}
 return trace*100+a+b+c+winner+other+error+(settled[0].status==="rejected"?1:0);
}
export function Chain(){return Promise.resolve(3).then(v=>{throw new Error("failed");}).catch(e=>e.message).finally(()=>Promise.resolve());}
export async function Empty(){const result=await Promise.all([]);return result.length;}
export async function Throw(){return await Promise.any([Promise.reject(3),Promise.reject(1)]).catch(e=>e.errors[0]+e.errors[1]);}
export async function Nested(){return await Promise.resolve(4).then(async v=>v+await Promise.resolve(1));}`;
const promiseJs=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(promiseSource)).toString('base64'));
const promiseExpected=[await promiseJs.Run(),await promiseJs.Chain(),await promiseJs.Empty(),await promiseJs.Throw(),await promiseJs.Nested()];
const promiseFile=join(root,'promises.php');
const promiseMethods=CompileSource(promiseSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(promiseFile,[runtime,...promiseMethods.map(m=>m.source),`
$pending=mu_Run();
if (!($pending instanceof MuPromise)) throw new Error('Expected Promise');
echo json_encode([MuPromise::await($pending),MuPromise::await(mu_Chain()),MuPromise::await(mu_Empty()),MuPromise::await(mu_Throw()),MuPromise::await(mu_Nested())]);
`].join('\n'));
run(['-l',promiseFile]);
assert.deepEqual(JSON.parse(run([promiseFile])),promiseExpected);
console.log('PHP executor, FIFO reactions, nested await, throw/catch/finally, all, allSettled, race, any passed:',promiseExpected);

const pathFiles={
    "source.ts": "export async function Read(path:string):Promise<number>{const mod=await import(path);return mod.next();}\nexport async function Run(){return (await Read('./one'))+(await Read('./two.js'))+(await Read('./one.ts'));}export async function Pair(name:string){const [a,b]=await Promise.all([import('./'+name),import('./'+name)]);return a===b?a.next():0;}",
    "one.ts": "let n=0;export function next(){return ++n;}",
    "two.ts": "let n=10;export function next(){return ++n;}"
};
const pathDir=mkdtempSync(join(root,'paths-'));
for (const [file,source] of Object.entries(pathFiles)) {
    const js=referenceJs(source).replace('import(path)',"import(path.replace(/[.](ts|js)$/, '')+'.mjs')").replaceAll("import('./' + name)","import('./' + name + '.mjs')");
    writeFileSync(join(pathDir,file.replace('.ts','.mjs')),js);
}
const pathJs=await import(pathToFileURL(join(pathDir,'source.mjs')));
const pathExpected=[await pathJs.Run(),await pathJs.Pair('one'),await pathJs.Read('./two')];
const pathPhp=CompileTypeScriptProject('source.ts',pathFiles,{targets:['php']}).outputs[0].methods;
const pathsFile=join(root,'paths.php');
writeFileSync(pathsFile,[runtime,...pathPhp.map(m=>m.source),`
$blocked=0;
foreach (['./absent','../outside','https://invalid','/absolute'] as $path) {
    try { MuPromise::await(mu_Read($path)); } catch (TypeError $e) { $blocked++; }
}
echo json_encode([[MuPromise::await(mu_Run()),MuPromise::await(mu_Pair('one')),MuPromise::await(mu_Read('./two'))],$blocked]);
`].join('\n'));
run(['-l',pathsFile]);
assert.deepEqual(JSON.parse(run([pathsFile])),[pathExpected,4]);
console.log('PHP runtime paths, module identity and invalid paths passed:',pathExpected);

const spreadSource=`export function Sum(a:number,b:number,c:number){return a+b+c;}
export class Box {
 #n=2;
 #add(a:number,b:number,c:number){return this.#n+a+b+c;}
 Read(){const parts:[number,number]=[1,2]; const f=this.#add.bind(this,...parts);return f(3);}
}
export function Run(){const t:[number,number]=[2,3];const f=Sum.bind(null,...t);const g=Sum.bind(null,1,...[2,3] as const);const b=new Box();return f(4)+g()+b.Read();}`;
const spreadJs=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(spreadSource)).toString('base64'));
const spreadFile=join(root,'spread-bind.php');
writeFileSync(spreadFile,[runtime,...CompileSource(spreadSource,{language:'typescript',targets:['php']}).outputs[0].methods.map(m=>m.source),
    'echo mu_Run();'].join('\n'));
run(['-l',spreadFile]);
assert.equal(Number(run([spreadFile])),spreadJs.Run());
console.log('PHP bind spread for tuples, readonly literals and private methods passed');

// Exercise async JavaScript directly as well as typed sources. A returned
// promise must still be pending in the caller's turn.
const jobsSource=`async function Run(){
    let trace=1;
    const job=Promise.resolve(2).then(v=>{trace=trace*10+v;});
    trace=trace*10+3;
    await job;
    const n=await Promise.resolve({then(resolve,reject){resolve(2);reject(7);}});
    return trace+n;
}`;
const jobsPhp=CompileSource(jobsSource,{targets:['php']}).outputs[0].methods;
const jobsPath=join(root,'promise-jobs.php');
writeFileSync(jobsPath,[runtime,...jobsPhp.map(m=>m.source),`
$trace=0;
$p=mu_Run()->then(function($n) use (&$trace){$trace=$n;return $n;});
$initial=$trace;
$final=MuPromise::await($p);
$cycle=MuPromise::resolve(1)->then(function() use (&$cycle){return $cycle;});
$blocked=false;
try { MuPromise::await($cycle); } catch(TypeError $e) { $blocked=true; }
echo json_encode([$initial,$final,$trace,$blocked]);
`].join('\n'));
run(['-l',jobsPath]);
const traceExpected=await Function(jobsSource+';return Run();')();
assert.deepEqual(JSON.parse(run([jobsPath])),[0,traceExpected,traceExpected,true]);
console.log('PHP JavaScript promise job order and cycle rejection passed');

// Native Node jobs are the oracle. The PHP host supplies a real local
// socket pair, and the generated function only knows about named events.
const eventSource=`export class Box {
 #n=2;
 async #inc(x:number){this.#n+=await Promise.resolve(x);return this.#n;}
 static async Wait(x:number){return await new Promise<number>(resolve=>setTimeout(()=>resolve(x),2));}
 async Add(x:number){return await this.#inc(await Box.Wait(x));}
 async *Values(){yield this.#n;yield await this.Add(2);}
}
export async function* Range(n:number){for(let i=0;i<n;i++) yield i;}
export async function Run(){
 const box=new Box();let sum=await box.Add(3);
 for await(const n of box.Values()){sum+=n;}
 for await(const n of Range(4)){sum+=n;}
 return sum;
}
export async function Timers(){
 let n=0;
 const cancelled=setTimeout(()=>{n=99;},0);clearTimeout(cancelled);
 queueMicrotask(()=>{n=1;});
 const result=await new Promise<number>(resolve=>{
    const timer=setInterval(()=>{n++;if(n===4){clearInterval(timer);resolve(n);}},2);
 });
 return await new Promise<number>(resolve=>setTimeout((v:number)=>resolve(v+1),1,result));
}
export async function* Counter():AsyncGenerator<number,number,number>{
 try {const v:number=yield 1;yield await Promise.resolve(v+1);return 9;}
 catch(e){yield 42;return 7;}
}
export async function* Delegated():AsyncGenerator<number,number,number>{yield* Counter();yield 99;return 0;}
export async function Test(){
 const gen=Counter();const a=gen.next();const b=gen.next(4);
 const c=await gen.next();const d=await gen.next();
 const other=Counter();await other.next();const e=await other.throw(1);
 const del=Delegated();const f=await del.next();const g=await del.next(5);
 return (await a).value+(await b).value+c.value+(d.done?10:0)+e.value+f.value+g.value;
}

export async function* Steps():AsyncGenerator<number,number,unknown>{
 try {
    yield 1;
    yield 2;
    return 7;
 } finally {
    await new Promise<void>(resolve=>setTimeout(resolve,1));
    log=log+1;
 }
}
let log=0;
export async function Close(){
 for await (const v of Steps()){if(v===1)break;}
 const it=Steps();
 await it.next();
 const end=await it.return(4);
 return log*10+end.value;
}
export async function Receive(target:EventTarget){
 return await new Promise<number>(resolve=>target.addEventListener("data",e=>resolve((e as CustomEvent<number>).detail),{once:true}));
}`;
const eventJs=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(eventSource)).toString('base64'));
const targetEvents=new EventTarget();
const received=eventJs.Receive(targetEvents);
targetEvents.dispatchEvent(new CustomEvent('data',{detail:17}));
const eventExpected=[await eventJs.Run(),await eventJs.Timers(),await eventJs.Test(),await eventJs.Close(),await received];
assert.deepEqual(eventExpected,[23,5,74,24,17]);
const eventFile=join(root,'event-loop.php');
const eventMethods=CompileSource(eventSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(eventFile,[runtime,...eventMethods.map(m=>m.source),`
[$r,$w]=stream_socket_pair(PHP_OS_FAMILY==='Windows'?STREAM_PF_INET:STREAM_PF_UNIX,STREAM_SOCK_STREAM,0);
stream_set_blocking($r,false);
stream_set_blocking($w,false);
$target=new MuEventTarget();
$received=mu_Receive($target);
$cancelled=MuEventLoop::watch($r,static function(){ throw new Error('Cancelled stream fired'); });
MuEventLoop::cancel($cancelled);
MuEventLoop::readable($r)->then(static function($stream) use ($target){
    $target->emit('data',(float)fread($stream,16));
});
MuEventLoop::writable($w)->then(static function($stream){
    MuEventLoop::setTimeout(static fn()=>fwrite($stream,'17'),1);
});
$watchdog=MuEventLoop::setTimeout(static function(){ throw new Error('Stream event timeout'); },3000);
$value=MuPromise::await($received);
MuEventLoop::cancel($watchdog);
if (MuEventLoop::tick(false)) throw new Error('Unexpected remaining watch');
fclose($r); fclose($w);
echo json_encode([MuPromise::await(mu_Run()),MuPromise::await(mu_Timers()),MuPromise::await(mu_Test()),MuPromise::await(mu_Close()),$value]);
`].join('\n'));
run(['-l',eventFile]);
const eventValues=JSON.parse(execFileSync(php,['-n',eventFile],{encoding:'utf8',windowsHide:true,timeout:12000}));
assert.deepEqual(eventValues,eventExpected);
console.log('PHP stream readiness, timer cancellation, async classes and generator lifecycle passed:',eventValues);

const plainAsync=`class Series {
    async *items(){yield await Promise.resolve(3);yield 4;}
    async sum(){let total=0;for await(const item of this.items()){total+=item;}return total;}
}
async function Read(){const list=new Series();return await list.sum();}`;
const seriesFile=join(root,'async-js.php');
writeFileSync(seriesFile,[runtime,...CompileSource(plainAsync,{targets:['php']}).outputs[0].methods.map(m=>m.source),
    'echo MuPromise::await(mu_Read());'].join('\n'));
run(['-l',seriesFile]);
assert.equal(Number(run([seriesFile])),await Function(plainAsync+';return Read();')());
console.log('PHP JavaScript async class generator passed');

const protocolSource=`class Counter implements AsyncIterable<number> {
 i=0;
 [Symbol.asyncIterator](){return this;}
 next(){this.i++;return Promise.resolve({done:this.i>2,value:this.i});}
}
class Sequence { async *[Symbol.asyncIterator](){yield 6;yield 7;} }
export async function Run(){
 let closed=0;
 const source={ [Symbol.asyncIterator](){return {i:0,async next(){this.i++;return {done:this.i>4,value:this.i};},async return(){closed+=1;return {done:true,value:0};}};}};
 let result=0;
 for await(const v of source){result+=v;if(v===2)break;}
 for await(const v of new Counter()){result+=v;}
 for await(const v of new Sequence()){result+=v;}
 return result+100*closed;
}
export async function* Forward(){
 const stream={ [Symbol.asyncIterator](){return {
     async next(){return {done:false,value:5};},
     async throw(error:unknown){return {done:false,value:7};},
     async return(){return {done:true,value:8};}
 };}};
 yield* stream;
}
export async function Delegate(){
 const it=Forward();
 const a=await it.next();
 const b=await it.throw(1);
 const c=await it.return(undefined);
 return (a.value as number)*100+(b.value as number)*10+(c.value as number);
}
export async function Broken(){
 let result=0;
 const source:any={ [Symbol.asyncIterator](){return {next(){return 1;}};}};
 try{for await(const n of source){break;}}catch(e){result+=1;}
 const closing:any={ [Symbol.asyncIterator](){return {next(){return {done:false,value:1};},return(){return 1;}};}};
 try{for await(const n of closing){break;}}catch(e){result+=2;}
 return result;
}`;
const protocolJs=await import('data:text/javascript;base64,'+Buffer.from(referenceJs(protocolSource)).toString('base64'));
const protocolExpected=[await protocolJs.Run(),await protocolJs.Delegate(),await protocolJs.Broken()];
assert.deepEqual(protocolExpected,[119,578,3]);
const protocolPath=join(root,'protocol.php');
const protocolPhp=CompileSource(protocolSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(protocolPath,[runtime,...protocolPhp.map(m=>m.source),
    'echo json_encode([MuPromise::await(mu_Run()),MuPromise::await(mu_Delegate()),MuPromise::await(mu_Broken())]);'].join('\n'));
run(['-l',protocolPath]);
assert.deepEqual(JSON.parse(execFileSync(php,['-n',protocolPath],{encoding:'utf8',windowsHide:true,timeout:10000})),protocolExpected);
console.log('PHP Symbol.asyncIterator factories, custom next/return/throw, delegation and malformed results passed:',protocolExpected);

// Browser oracle: execute these four functions in a document in Chromium.
// The verifier itself has no runtime dependency on a browser installation.
const domSource=`export function Run(){
 const root=document.createElement("section"), child=document.createElement("button");
 root.appendChild(child);
 const ac=new AbortController();
 let t="";
 const record=(e:Event)=>{t+=e.eventPhase;};
 root.addEventListener("go",record,true);
 root.addEventListener("go",record);
 root.addEventListener("go",record);
 child.addEventListener("go",function(this:EventTarget,e){t+=this===e.currentTarget?"T":"F";},true);
 child.addEventListener("go",{handleEvent(e){t+=e.composedPath().length;e.preventDefault();}},{once:true});
 child.addEventListener("go",e=>{t+="P";e.preventDefault();},{passive:true});
 root.addEventListener("go",e=>{t+="X";},{signal:ac.signal});
 ac.abort();
 const first=new CustomEvent("go",{detail:4,bubbles:true,cancelable:true});
 const ok=child.dispatchEvent(first);
 const ok2=child.dispatchEvent(new Event("go",{bubbles:true,cancelable:true}));
 return t+(ok?"Y":"N")+(ok2?"Y":"N")+(first.currentTarget===null?"C":"F")+first.composedPath().length;
}
export function Shadow(){
 const top=document.createElement("main"),host=document.createElement("div");
 top.append(host);
 const shadow=host.attachShadow({mode:"closed"});
 const inner=document.createElement("span");shadow.append(inner);
 let t="";
 const mark=(e:Event)=>{t+=e.eventPhase;t+=e.target===host?"H":"I";t+=e.composedPath().length;};
 top.addEventListener("test",mark,true);
 host.addEventListener("test",mark,true);
 host.addEventListener("test",mark);
 shadow.addEventListener("test",mark);
 top.addEventListener("test",mark);
 inner.dispatchEvent(new Event("test",{bubbles:true,composed:true}));
 inner.dispatchEvent(new Event("test",{bubbles:true}));
 inner.dispatchEvent(new Event("test",{composed:true}));
 return t;
}
export function Changes(){
 const root=document.createElement("div"),child=document.createElement("span");root.append(child);
 let t="";
 const removed=()=>{t+="X";};
 const late=()=>{t+="L";};
 child.addEventListener("test",e=>{t+="A";child.removeEventListener("test",removed);child.addEventListener("test",late);child.remove();},{once:true});
 child.addEventListener("test",removed);
 root.addEventListener("test",e=>{t+="R";});
 child.dispatchEvent(new Event("test",{bubbles:true}));
 child.dispatchEvent(new Event("test"));
 root.append(child);
 child.addEventListener("s",e=>{e.stopPropagation();t+="S";});
 child.addEventListener("s",e=>{t+="B";e.stopImmediatePropagation();});
 child.addEventListener("s",removed);root.addEventListener("s",removed);
 child.dispatchEvent(new Event("s",{bubbles:true}));
 const nested=new Event("r");
 child.addEventListener("r",e=>{try {child.dispatchEvent(e);} catch(err){t+="D";}});
 child.dispatchEvent(nested);
 child.onclick=e=>{t+="K";return false;};
 const ok=child.dispatchEvent(new Event("click",{cancelable:true}));
 return t+(ok?"Y":"N");
}
export function Related(){
 const host=document.createElement("div"),s=host.attachShadow({mode:"open"});
 const a=document.createElement("span"),b=document.createElement("span");s.append(a,b);
 let result="";
 s.addEventListener("mouseout",e=>{result+=(e as MouseEvent).relatedTarget===b?"B":"?";});
 host.addEventListener("mouseout",e=>{result+="H";});
 a.dispatchEvent(new MouseEvent("mouseout",{bubbles:true,composed:true,relatedTarget:b}));
 const light=document.createElement("p"), slot=document.createElement("slot");s.append(slot);host.append(light);
 s.addEventListener("sample",e=>{result+=e.composedPath().length;});
 light.dispatchEvent(new Event("sample",{bubbles:true}));
 return result;
}`;
const domExpected=['1T2P31TP3NYC0','1H22H23I42H23H23I21H22H22H2','ARLSBDKN','B4'];
const domPath=join(root,'dom.php');
const domPhp=CompileSource(domSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(domPath,[runtime,...domPhp.map(m=>m.source),`
$errors=0;
MuEventTarget::$reportError=static function($error) use (&$errors){$errors++;};
$target=new MuEventTarget();
$target->addEventListener('x',static function(){ throw new Error('test'); });
$target->addEventListener('x',static function($e){ $e->preventDefault(); });
$ok=$target->dispatchEvent(new MuDomEvent('x',['cancelable'=>true]));
echo json_encode([[mu_Run(),mu_Shadow(),mu_Changes(),mu_Related()],$errors,$ok]);
`].join('\n'));
run(['-l',domPath]);
assert.deepEqual(JSON.parse(run([domPath])),[domExpected,1,false]);
console.log('PHP DOM capture, bubbling, cancellation, abort, mutation, shadow retargeting and slots match browser traces');

// Native browser reference from a detached test page. All successful
// navigations below are captured by the PHP host, with no network requests.
const controlsSource=`export function Actions(){
 const form=document.createElement("form"), q=document.createElement("input"), submit=document.createElement("button"), reset=document.createElement("button");
 document.body.appendChild(form);
 const box=document.createElement("input");box.type="checkbox";box.name="enabled";
 const a=document.createElement("input"),b=document.createElement("input");
 a.type="radio";b.type="radio";a.name="r";b.name="r";a.defaultChecked=true;
 q.required=true;q.name="q";submit.name="go";submit.value="send";reset.type="reset";
 form.append(q,box,a,b,submit,reset);
 let trace="";
 form.addEventListener("invalid",()=>{trace+="I";},true);
 form.addEventListener("submit",e=>{trace+=e.submitter===submit?"S":"N";e.preventDefault();});
 box.addEventListener("click",e=>{trace+=box.checked?"C":"F";e.preventDefault();},{once:true});
 box.addEventListener("input",()=>{trace+="i";});
 box.addEventListener("change",()=>{trace+="c";});
 submit.click();box.click();trace+=box.checked?"F":"U";box.click();b.click();
 trace+=a.checked?"F":"B";
 q.value="test";submit.click();form.requestSubmit();
 const data=new FormData(form,submit);
 trace+=data.get("enabled");trace+=data.get("go");
 form.addEventListener("reset",e=>e.preventDefault(),{once:true});
 reset.click();trace+=q.value;reset.click();
 trace+=box.checked?"F":"R";trace+=a.checked?"A":"F";trace+=q.value;
 return trace;
}
export function Focus(){
 const a=document.createElement("input"),b=document.createElement("input");document.body.append(a,b);
 let result="";
 a.addEventListener("focus",()=>{result+="1";});
 a.addEventListener("blur",()=>{result+="2";});
 b.addEventListener("focusin",()=>{result+="3";});
 a.focus();b.focus();b.blur();
 const link=document.createElement("a");link.href="#never";link.addEventListener("click",e=>e.preventDefault());link.click();
 return result+(document.activeElement===document.body?"Y":"N")+location.hash;
}`;
const controlsFile=join(root,'controls.php');
const controls=CompileSource(controlsSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(controlsFile,[runtime,...controls.map(m=>m.source),'echo json_encode([mu_Actions(),mu_Focus()]);'].join('\n'));
run(['-l',controlsFile]);
assert.deepEqual(JSON.parse(run([controlsFile])),['ICUicBSNonsendtestRA','123Y']);
console.log('PHP form activation, validation, cancellation, radio groups, reset and focus match Chrome');

const inputSource=`export function Setup(){
 const form=document.createElement("form");
 form.action="../find?stale=1#result";
 const q=document.createElement("input");q.id="field";q.name="q";q.required=true;
 const skip=document.createElement("input");skip.disabled=true;skip.name="disabled";skip.value="no";
 const submit=document.createElement("button");submit.name="go";submit.value="yes";submit.id="send";
 form.append(q,skip,submit);document.body.appendChild(form);
 const events=document.createElement("input");events.id="log";document.body.appendChild(events);
 q.addEventListener("keydown",e=>{if(e.key==="!")e.preventDefault();});
 q.addEventListener("beforeinput",e=>{if(e.data==="#")e.preventDefault();});
 q.addEventListener("input",()=>{events.value+="i";});
 q.addEventListener("change",()=>{events.value+="c";});
 submit.addEventListener("mousedown",e=>{events.value+=e.clientX;});
 form.addEventListener("submit",e=>{events.value+=e.submitter===submit?"S":"N";});
 form.addEventListener("formdata",e=>{e.formData.append("q","extra");});
 return q;
}
export function Navigate(){
 const a=document.createElement("a");a.href="../page";
 document.body.appendChild(a);a.click();
 history.pushState({n:1},"","?n=1");
 history.replaceState({n:2},"","?n=2");
 location.hash="top";
 return location.href;
}
export function Post(){
 const form=document.createElement("form"),field=document.createElement("input");
 field.name="msg";field.value="a b";form.method="post";form.action="/post";
 document.body.appendChild(form);form.appendChild(field);
 form.addEventListener("submit",e=>e.preventDefault());
 form.requestSubmit();form.submit();return location.pathname;
}`;
const inputFile=join(root,'native-input.php');
const inputMethods=CompileSource(inputSource,{language:'typescript',targets:['php']}).outputs[0].methods;
writeFileSync(inputFile,[runtime,...inputMethods.map(m=>m.source),`
$requests=[];
MuNavigation::configure('https://demo.invalid/shop/start',static function($request) use (&$requests){
    $requests[]=[$request['method'],$request['url'],$request['body']];
});
$field=mu_Setup();
MuInput::readLine($field,STDIN);
$doc=MuEventTarget::document();
MuInput::pointer($doc->getElementById('send'),12,7);
$log=$doc->getElementById('log')->get('value');
$nav=mu_Navigate();
$changes=[];
MuEventTarget::window()->addEventListener('hashchange',static function($e) use (&$changes){$changes[]=$e->get('newURL');});
MuEventTarget::window()->addEventListener('popstate',static function($e) use (&$changes){$changes[]=$e->get('state')->get('n');});
MuNavigation::history()->back();
MuEventLoop::run();
$back=MuNavigation::location()->get('href');
$post=mu_Post();
echo json_encode([$log,$nav,$back,$changes,$post,$requests],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
`].join('\n'));
run(['-l',inputFile]);
const nativeInput=execFileSync(php,['-n',inputFile],{encoding:'utf8',input:'a! #ä\n',timeout:10000,windowsHide:true});
const findRequest=['GET','https://demo.invalid/find?q=a+%C3%A4&go=yes&q=extra#result',null];
const topUrl='https://demo.invalid/page?n=2#top',baseUrl='https://demo.invalid/page?n=2';
assert.deepEqual(JSON.parse(nativeInput),['iiicS12S',topUrl,baseUrl,[topUrl,2,baseUrl],'/post',
    [findRequest,findRequest,['GET','https://demo.invalid/page',null],['GET',topUrl,null],['POST','https://demo.invalid/post','msg=a+b']]]);
console.log('PHP UTF-8 stdin, key filtering, pointer input, history, formdata and GET/POST actions passed');

const routingSource=`function Route(){
    const form=document.createElement("form");
    form.id="order";
    const field=document.createElement("input");
    field.name="sku";field.setAttribute("value","A B");
    const submit=document.createElement("button");
    submit.setAttribute("form","order");
    submit.formMethod="post";submit.formAction="/submit";submit.name="action";submit.value="save";
    form.append(field);document.body.append(form,submit);
    form.requestSubmit(submit);
    return location.pathname;
}`;
const routingFile=join(root,'route.php');
writeFileSync(routingFile,[runtime,...CompileSource(routingSource,{targets:['php']}).outputs[0].methods.map(m=>m.source),`
$sent=[];
MuNavigation::configure('https://demo.invalid/app',static function($request) use (&$sent){
    $sent[]=[$request['method'],$request['url'],$request['body']];
    return false;
});
$path=mu_Route();
$errors=0;
try { MuNavigation::history()->pushState(null,'','https://other.invalid/app'); } catch (Error $e) { $errors++; }
try { MuNavigation::location()->assign('file:///not-allowed'); } catch (TypeError $e) { $errors++; }
echo json_encode([$path,$sent,$errors]);
`].join('\n'));
run(['-l',routingFile]);
assert.deepEqual(JSON.parse(run([routingFile])),['/app',[['POST','https://demo.invalid/submit','sku=A+B&action=save']],2]);
console.log('PHP external submitter, override, host veto and rejected navigation passed');

// Chrome reference for overlapping positioned boxes, clipping and pointer-events.
const hitSource=`export function Hit(){
 const panel=document.createElement("section"), front=document.createElement("div"), back=document.createElement("div");
 panel.style.position="absolute";panel.style.left="20px";panel.style.top="10px";panel.style.width="120px";panel.style.height="70px";panel.style.overflow="hidden";
 front.id="front";front.style.position="absolute";front.style.left="25px";front.style.top="5px";front.style.width="120px";front.style.height="50px";front.style.zIndex="3";
 back.id="back";back.style.position="absolute";back.style.left="10px";back.style.top="5px";back.style.width="80px";back.style.height="50px";
 document.body.appendChild(panel);panel.append(front,back);
 let out=document.elementFromPoint(60,20)!.id;
 out+=document.elementsFromPoint(60,20)[1].id;
 front.style.pointerEvents="none";out+=document.elementFromPoint(60,20)!.id;
 front.style.pointerEvents="auto";out+=document.elementFromPoint(140,20)===front?"X":"C";
 out+=front.getBoundingClientRect().left;
 front.hidden=true;out+=document.elementFromPoint(60,20)!.id;
 return out;
}`;
const hitFile=join(root,'hit.php');
writeFileSync(hitFile,[runtime,...CompileSource(hitSource,{language:'typescript',targets:['php']}).outputs[0].methods.map(m=>m.source),'echo mu_Hit();'].join('\n'));
run(['-l',hitFile]);
assert.equal(run([hitFile]),'frontbackbackC45back');
console.log('PHP coordinate hit tests match Chrome');

const uploadSource=`export function Build(){
 const form=document.createElement("form"), input=document.createElement("input"), submit=document.createElement("button");
 input.id="photo";input.type="file";input.name="media";input.required=true;input.multiple=true;
 submit.id="send";submit.name="action";submit.value="save";
 form.method="post";form.action="/upload#local";form.enctype="multipart/form-data";
 form.addEventListener("formdata",event=>event.formData.append("title","Grüße"));
 form.append(input,submit);document.body.appendChild(form);
 const overlay=document.createElement("div");overlay.id="overlay";document.body.appendChild(overlay);
 return input;
}
export function Search(){
 const form=document.createElement("form"),field=document.createElement("input");
 field.name="q";field.value="a b";form.action="/search";form.append(field);
 document.body.append(form);form.requestSubmit();
 form.action="/save";form.method="post";form.submit();
}
export async function Send(){
 const data=new FormData();
 data.append("part",new File(["ABC"],"test.txt",{type:"text/plain"}));
 data.append("part",new Blob(["Z"],{type:"text/plain"}),"again.txt");
 const response=await fetch("/fetch",{method:"POST",body:data});
 const result=await response.json();
 return response.ok?result.answer:0;
}
export async function Status(){
 const response=await fetch("/redirect");
 return response.status;
}`;
const transportFile=join(root,'http.php');
writeFileSync(transportFile,[runtime,...CompileSource(uploadSource,{language:'typescript',targets:['php']}).outputs[0].methods.map(m=>m.source),`
$blocked=0;
try { MuPromise::await(MuNavigation::fetch('/disabled')); } catch (Error $e) { $blocked++; }
MuNavigation::connect($argv[1],3,65536);
try { MuPromise::await(MuNavigation::fetch('https://outside.invalid/blocked')); } catch (TypeError $e) { $blocked++; }
mu_Search();
$file=mu_Build();
$button=MuEventTarget::document()->getElementById('send');
$overlay=MuEventTarget::document()->getElementById('overlay');
$button->setBounds(10,20,100,40);
$overlay->setBounds(10,20,100,40,static fn($x,$y)=>$x<10);
if (MuInput::pointerAt(24,44,0,2)!==$overlay) throw new Error('mask');
MuInput::pointerAt(60,60,0,2); // required file missing
$stream=fopen($argv[2],'rb');
$upload=MuUpload::fromStream($stream,'input.bin');
fclose($stream);
$file->selectFiles($upload,new MuUpload('data','folder/second.txt','text/plain'));
if (MuInput::pointerAt(60,60,0,2)!==$button) throw new Error('pixel ratio');
$status=MuNavigation::lastResponse()->status;
$file->get('form')->reset();
echo json_encode([$blocked,$status,$file->get('files')->length(),MuPromise::await(mu_Send()),MuPromise::await(mu_Status())]);
`].join('\n'));
run(['-l',transportFile]);
const {createServer}=await import('node:http');
const {execFile}=await import('node:child_process');
const {promisify}=await import('node:util');
const sampleFile=join(root,'upload.bin'),sample=Buffer.from([0,13,10,255,1,128,65]);
writeFileSync(sampleFile,sample);
const requests=[];
const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    requests.push({url:req.url,method:req.method,body:Buffer.concat(chunks),type:req.headers['content-type']});
    if(req.url==='/redirect') res.writeHead(302,{Location:'/forbidden'});
    else res.writeHead(req.url==='/upload'?201:200,{'Content-Type':'application/json'});
    res.end('{"answer":42}');
});
await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
try {
    const base='http://127.0.0.1:'+server.address().port;
    const {stdout}=await promisify(execFile)(php,['-n',transportFile,base+'/index',sampleFile],{windowsHide:true,timeout:15000});
    assert.deepEqual(JSON.parse(stdout),[2,201,0,42,302]);
    assert.deepEqual(requests.map(r=>[r.method,r.url]),[['GET','/search?q=a+b'],['POST','/save'],['POST','/upload'],['POST','/fetch'],['GET','/redirect']]);
    assert.equal(requests[1].body.toString(),'q=a+b');
    const parseParts=r=>new Response(r.body,{headers:{'Content-Type':r.type}}).formData();
    const form=await parseParts(requests[2]),files=form.getAll('media');
    assert.equal(files.length,2);
    assert.deepEqual(Buffer.from(await files[0].arrayBuffer()),sample);
    assert.equal(files[0].name,'input.bin');
    assert.equal(files[1].name,'second.txt');
    assert.equal(await files[1].text(),'data');
    assert.equal(form.get('title'),'Grüße');
    assert.equal(form.get('action'),'save');
    const parts=(await parseParts(requests[3])).getAll('part');
    assert.deepEqual(parts.map(p=>p.name),['test.txt','again.txt']);
    assert.deepEqual(await Promise.all(parts.map(p=>p.text())),['ABC','Z']);
} finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
}
console.log('PHP loopback HTTP, click targeting, binary multipart, File/Blob, fetch JSON, origin and redirect checks passed');

// The slow response is released only by a second request started by a timer.
const extensionArgs=['-n'];
if (process.platform==='win32' && existsSync(resolve(php,'../ext'))) extensionArgs.push('-d','extension_dir='+resolve(php,'../ext'));
for (const name of ['curl','gd']) {
    if (!run(['-r','echo (int)extension_loaded("'+name+'");']).endsWith('1')) extensionArgs.push('-d','extension='+name);
}
const renderSource=`
export function Draw(){
    const style=document.createElement("style");
    style.textContent=".panel {position:absolute; left:10%; top:5px; width:50%; height:40px; background:#0f0; border:2px solid #000; overflow:hidden} #tile {background-color:blue} div {background-color:red}";
    document.body.appendChild(style);
    const panel=document.createElement("section"), tile=document.createElement("div");
    panel.className="panel";
    tile.id="tile";
    tile.setAttribute("style","position:absolute; left:50%; top:10px; width:100%; height:20px");
    panel.appendChild(tile);
    document.body.appendChild(panel);
    return document.elementFromPoint(80,20)!.id;
}
export async function Request(path:string){
    const res=await fetch(path);
    return await res.text();
}`;
const asyncFile=join(root,'async-http.php');
const methods=source=>CompileSource(source,{language:'typescript',targets:['php']}).outputs[0].methods.map(m=>m.source);
writeFileSync(asyncFile,[runtime,...methods(renderSource),...methods(uploadSource),`
MuEventTarget::viewport(200,100);
$doc=MuEventTarget::document();
$hit=mu_Draw();
$tile=$doc->getElementById('tile');
$png=$doc->renderPng();
file_put_contents($argv[2],$png);
$image=imagecreatefromstring($png);
$pixels=[];
foreach ([[20,5],[25,10],[80,20],[122,20],[130,20]] as [$x,$y]) $pixels[]=imagecolorat($image,$x,$y);
$tile->get('style')->put('backgroundColor','rgb(1,2,3)');
$pixels[]=imagecolorat(imagecreatefromstring($doc->renderPng()),80,20);
$tile->get('style')->put('display','none');
$pixels[]=imagecolorat(imagecreatefromstring($doc->renderPng()),80,20);
MuNavigation::connectAsync($argv[1],3,4096);
$order=[];
$slow=mu_Request('/slow');
MuEventLoop::setTimeout(static function () use (&$order) {
    $order[]='timer';
    mu_Request('/fast')->then(static function ($value) use (&$order) { $order[]=$value; });
},20);
$order[]=MuPromise::await($slow);
MuEventLoop::run();
$field=mu_Build();
$field->selectFiles(new MuUpload('hello','hello.txt','text/plain'));
$doc->getElementById('send')->click();
$queued=MuNavigation::lastResponse()===null;
$status=MuPromise::await(MuNavigation::pendingResponse())->status;
$redirect=MuPromise::await(mu_Status());
$errors=0;
try { MuPromise::await(MuNavigation::fetch('/large')); } catch (RangeException $e) { $errors++; }
try { MuPromise::await(MuNavigation::fetch('https://outside.invalid/')); } catch (TypeError $e) { $errors++; }
MuNavigation::connectAsync($argv[1],0.1);
try { MuPromise::await(MuNavigation::fetch('/timeout')); } catch (RuntimeException $e) { $errors++; }
echo json_encode([$hit,$pixels,$order,$queued,$status,$redirect,$errors,MuTransfers::pending()]);
`].join('\n'));
let waiting,posted;
const seen=[];
const gate=createServer(async(req,res)=>{
    seen.push(req.url);
    if(req.url==='/slow'){waiting=res;return;}
    if(req.url==='/timeout')return;
    if(req.url==='/fast'){
        res.end('fast');
        setTimeout(()=>waiting?.end('slow'),60);
    } else if(req.url==='/upload'){
        const data=[];
        for await(const part of req)data.push(part);
        posted=Buffer.concat(data).toString();
        res.writeHead(201);res.end();
    } else if(req.url==='/redirect'){
        res.writeHead(302,{Location:'/forbidden'});res.end();
    } else res.end('x'.repeat(5000));
});
await new Promise((ok,fail)=>gate.once('error',fail).listen(0,'127.0.0.1',ok));
try {
    const {stdout}=await promisify(execFile)(php,[...extensionArgs,asyncFile,'http://127.0.0.1:'+gate.address().port+'/',join(root,'css.png')],{timeout:10000,windowsHide:true});
    assert.deepEqual(JSON.parse(stdout),['tile',[0,0x00ff00,255,0,0xffffff,0x010203,0x00ff00],['timer','fast','slow'],true,201,302,3,false]);
    assert.deepEqual(seen,['/slow','/fast','/upload','/redirect','/large','/timeout']);
    assert.match(posted,/filename="hello.txt"/);
    assert.match(posted,/hello\r\n/);
} finally {
    gate.closeAllConnections();
    await new Promise(resolve=>gate.close(resolve));
}
console.log('PHP async HTTP concurrency, timer, multipart, errors, CSS cascade, hit and PNG pixel checks passed');

// Optional real layout profile. Explicit MU_CHROMIUM is binding, including in CI.
const chromium = process.env.MU_CHROMIUM || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(path=>existsSync(path));
if (!chromium) console.log('SKIP PHP browser layout: configure MU_CHROMIUM');
else {
    const source=`
export function Arrange(){
    const row=document.createElement("section"), fixed=document.createElement("div"), grow=document.createElement("div");
    row.setAttribute("style","display:flex;width:300px;height:60px;gap:10px;align-items:center");
    fixed.style.flex="0 0 80px";
    fixed.style.height="20px";
    grow.id="grow";
    grow.setAttribute("style","flex:1;height:30px;background:#128348");
    row.append(fixed,grow);
    const grid=document.createElement("div"),one=document.createElement("div"),two=document.createElement("div"),three=document.createElement("div");
    grid.id="grid";
    grid.setAttribute("style","display:grid;width:310px;grid-template-columns:1fr 2fr;grid-template-rows:30px 20px;gap:10px");
    two.id="cell";
    two.style.backgroundColor="#1248ef";
    three.id="span";
    three.style.gridColumn="1 / -1";
    grid.append(one,two,three);
    const words=document.createElement("p");
    words.id="words";
    words.setAttribute("dir","rtl");
    words.setAttribute("style","margin:0;width:165px;font:18px/30px Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere");
    words.textContent="العربية שלום\\nGrüße aus Köln und Düsseldorf\\n日本語 中文 한국어";
    document.body.append(row,grid,words);
    return grow.getClientRects()[0].width+grid.clientHeight;
}
export function Resize(){
    const grid=document.getElementById("grid")!;
    grid.style.gridTemplateColumns="2fr 1fr";
    return document.getElementById("cell")!.getBoundingClientRect().width;
}`;
    const layoutFile=join(root,'layout.php');
    const helper=new URL('render.mjs',PortableRuntimeSources.php);
    writeFileSync(layoutFile,[runtime,...methods(source),`
MuEventTarget::useChromium($argv[1],$argv[2],$argv[3]);
MuEventTarget::viewport(340,380);
$doc=MuEventTarget::document();
$sum=mu_Arrange();
$png=$doc->renderPng();
file_put_contents($argv[4],$png);
$image=imagecreatefromstring($png);
$ink=0;
for ($y=120;$y<340;$y++) for ($x=0;$x<165;$x++) if (imagecolorat($image,$x,$y)!==0xffffff) $ink++;
$boxes=[];
foreach (['grow','cell','span','words'] as $name) {
    $rect=$doc->getElementById($name)->getBoundingClientRect();
    $boxes[]=[$rect->left,$rect->top,$rect->width,$rect->height];
}
$words=$doc->getElementById('words');
$fragments=$words->textFragments();
$lines=array_unique(array_map(static fn($r)=>round($r->top/30),$fragments));
$hit=$doc->elementFromPoint(130,70)->get('id');
$resize=mu_Resize();
MuEventTarget::useGd();
echo json_encode([$sum,$boxes,$hit,$resize,imagesx($image),imagesy($image),imagecolorat($image,110,30),
    imagecolorat($image,130,70),$ink,count($lines),count($fragments)]);
`].join('\n'));
    const {fileURLToPath}=await import('node:url');
    const output=execFileSync(php,[...extensionArgs,layoutFile,process.execPath,resolve(chromium),fileURLToPath(helper),join(root,'text.png')],
        {encoding:'utf8',timeout:85000,windowsHide:true});
    const [sum,boxes,hit,resize,width,height,green,blue,ink,lines,fragments]=JSON.parse(output);
    assert.equal(sum,270);
    assert.deepEqual(boxes.slice(0,3),[[90,15,210,30],[110,60,200,30],[0,100,310,20]]);
    assert.equal(hit,'cell');
    assert.equal(resize,100);
    assert.deepEqual([width,height,green,blue],[340,380,0x128348,0x1248ef]);
    assert.ok(ink>200 && ink<16000 && lines>=4 && fragments>=lines && boxes[3][3]>=120);
    console.log('PHP Chromium flex, grid, hit, reflow and multilingual text passed',{lines,fragments,ink});
}

// Synthetic WOFF probe with a single rectangle glyph A and a 1.5 em advance.
if (chromium) {
    const font=Buffer.from('d09GRgABAAAAAAJIAAoAAAAAAmwAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAABPUy8yAAABZAAAAC4AAABgRSFFxWNtYXAAAAGcAAAAKQAAADQADACUZ2x5ZgAAAdAAAAAYAAAAGCaLMXhoZWFkAAAA9AAAADYAAAA2L2ELXmhoZWEAAAEsAAAAIAAAACQEsgljaG10eAAAAZQAAAAIAAAACAfQAABsb2NhAAAByAAAAAYAAAAGAAwAAG1heHAAAAFMAAAAFgAAACAABAAGbmFtZQAAAegAAABPAAAAYC5Mjthwb3N0AAACOAAAAA8AAAAmACgAAAABAAAAAQAA+VhmAV8PPPUAAwPoAAAAAOddY+EAAAAA511j4QAAAAABkAK8AAAAAwACAAAAAAAAeJxjYGRgYFb4b8HAwHqHgYHFh3ECA1AEBTABAFAqAyF4nGNgZGBgYGJgYQDRIBYaAAABEgALAAB4nGNgZn7BOIGBlYGFgTBgRObYAwGQcmRwZFb4b8HAwKzAcAJNvQIDAwD2DQVtAAAB9AAABdwAAHicY2BgYGJgYGAGYhEgyQimWRgUgDQLEIL4jv//Q8j/B8B8BgBSlwadAAAAAAAAAAAMAAAAAQAAAAABkAK8AAMAADERIREBkAK8/UR4nCWIwQnAIBAERyNIPqkgdaQLQexA4fAjCAf2nzPZZZdhgMCDY8cRv9/xxpEDF04zl/Vnb3SnlXU2KdLXqEpikVEmDaHYuplBRV9BnAvYAHicY2BiwA9A8ioAAJ4AKQA=','base64');
    const liveFile=join(root,'live.php');
    const liveSource=`
export function Start(){
    const host=document.createElement("div");
    host.id="panel";
    document.body.appendChild(host);
    const shadow=host.attachShadow({mode:"closed"});
    const sheet=document.createElement("link");
    sheet.rel="stylesheet";sheet.href="/styles/main.css";
    const cell=document.createElement("div");cell.id="inside";cell.textContent="AA";
    const slot=document.createElement("slot");slot.name="image";
    shadow.append(sheet,cell,slot);
    const image=document.createElement("img");
    image.slot="image";image.src="/tile.png";image.id="photo";
    host.appendChild(image);
    const ignored=document.createElement("img");ignored.src="/denied.png";
    document.body.appendChild(ignored);
    const id=requestAnimationFrame(()=>{cell.textContent="bad";});
    cancelAnimationFrame(id);
    requestAnimationFrame(()=>{cell.textContent="AAA";});
    return shadow;
}`;
    writeFileSync(liveFile,[runtime,...methods(liveSource),`
MuNavigation::connectAsync($argv[4],3);
MuEventTarget::useLiveChromium($argv[1],$argv[2],$argv[3]);
MuEventTarget::viewport(200,120);
$doc=MuEventTarget::document();
foreach (['/styles/main.css'=>'text/css','/tile.png'=>'image/png','/glyph.woff'=>'font/woff'] as $path=>$type)
    MuPromise::await(MuEventTarget::loadResource($path,$type));
$blocked=false;
try { MuPromise::await(MuEventTarget::loadResource('https://outside.invalid/x','image/png')); } catch (TypeError $e) { $blocked=true; }
$root=mu_Start();
$host=$doc->getElementById('panel');
$open=$doc->createElement('section');
$open->setBounds(110,0,60,30);
$doc->get('body')->appendChild($open);
$other=$open->attachShadow(['mode'=>'open']);
$inner=$doc->createElement('div');
$inner->setAttribute('style','height:24px;background:blue');
$other->appendChild($inner);
MuEventLoop::run();
$first=$doc->renderPng();
$cell=$root->elementFromPoint(5,5);
$checks=[$blocked,$doc->elementFromPoint(5,5)===$host,$host->get('shadowRoot')===null,
    $root->elementFromPoint(115,5)===null,$other->elementFromPoint(115,5)===$inner,$doc->elementFromPoint(115,5)===$open,
    $doc->elementFromPoint(8,40)===$doc->getElementById('photo')];
$width=$cell->getBoundingClientRect()->width;
$seen=[];
$cell->addEventListener('click',static function ($event) use (&$seen,$cell) { $seen[]=$event->target===$cell; });
$host->addEventListener('click',static function ($event) use (&$seen,$host) { $seen[]=$event->target===$host; });
MuInput::pointerAt(5,5);
$start=hrtime(true);
$frames=[];
$draw=static function ($time) use (&$draw,&$frames,$inner,$doc) {
    $inner->get('style')->put('backgroundColor',count($frames)%2?'blue':'red');
    $image=imagecreatefromstring($doc->renderPng());
    $frames[]=imagecolorat($image,115,5);
    if (count($frames)<12) MuEventLoop::requestAnimationFrame($draw);
};
MuEventLoop::requestAnimationFrame($draw);
MuEventLoop::run();
$ms=(hrtime(true)-$start)/1e6;
$picture=imagecreatefromstring($first);
file_put_contents($argv[5],$first);
MuEventTarget::clearResources();
$checks[]=imagecolorat(imagecreatefromstring($doc->renderPng()),8,40)===0xffffff;
MuEventTarget::useGd();
echo json_encode([$checks,$seen,$width,imagecolorat($picture,8,40),$frames,$ms]);
`].join('\n'));
    const fetched=[];
    const assets=createServer((req,res)=>{
        fetched.push(req.url);
        if(req.url==='/styles/main.css')res.end('@font-face{font-family:MuProbe;src:url(../glyph.woff)} #inside{display:block;width:max-content;font:20px/30px MuProbe;background:#33cc99} ::slotted(img){display:block;width:20px;height:20px}');
        else if(req.url==='/glyph.woff')res.end(font);
        else if(req.url==='/tile.png')res.end(readFileSync(join(root,'tile.png')));
        else {res.writeHead(404);res.end();}
    });
    execFileSync(php,[...extensionArgs,'-r',"$im=imagecreatetruecolor(2,2);imagefill($im,0,0,0xff9900);imagepng($im,$argv[1]);",join(root,'tile.png')]);
    await new Promise((ok,fail)=>assets.once('error',fail).listen(0,'127.0.0.1',ok));
    try {
        const {fileURLToPath}=await import('node:url');
        const args=[...extensionArgs,liveFile,process.execPath,resolve(chromium),fileURLToPath(new URL('render.mjs',PortableRuntimeSources.php)),
            'http://127.0.0.1:'+assets.address().port+'/',join(root,'live.png')];
        const {stdout}=await promisify(execFile)(php,args,{timeout:60000,windowsHide:true});
        const [checks,events,width,pixel,frames,ms]=JSON.parse(stdout);
        assert.deepEqual(fetched,['/styles/main.css','/tile.png','/glyph.woff']);
        assert.deepEqual(checks,Array(8).fill(true));
        assert.deepEqual(events,[true,true]);
        assert.equal(width,90);
        assert.equal(pixel,0xff9900);
        assert.deepEqual(frames,Array.from({length:12},(_,i)=>i%2?255:0xff0000));
        console.log('PHP external CSS, WOFF, PNG, slots, both shadow modes and 12 live frames passed in',Math.round(ms),'ms');
    } finally {
        assets.closeAllConnections();
        await new Promise(resolve=>assets.close(resolve));
    }
}

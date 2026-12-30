import { coreCases, RunCoreCase } from './core-cases.mjs';
export const methods = {
    Echo: 'function(/*#value*/x)/*#value*/{return x;}',
    Add: 'function(/*#double*/a,/*#double*/b)/*#double*/{return a+b;}',
    Append: 'function(/*#value[]*/items,/*#value*/x)/*#value[]*/{items.push(x);return items;}',
    Callback: 'function(/*#value*/callback,/*#double*/x)/*#double*/{return callback(x);}',
    Fail: 'function()/*#double*/{throw new Error("fixture failure");}',
    Rng: 'function(/*#int*/seed)/*#double[]*/{const /*#double[]*/values=[];for(let /*#int*/i=0;i<256;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;values.push(seed>>>0);}return values;}'
};
export const coreExpectations = [];
for (const [i, fixture] of coreCases.entries()) {
    const pattern = new RegExp('\\b(' + Object.keys(fixture.methods).join('|') + ')\\b', 'g');
    for (const [name, source] of Object.entries(fixture.methods)) methods['Case' + i + name] = source.replace(pattern, name => 'Case' + i + name);
    coreExpectations.push(['Case' + i + 'Run', RunCoreCase(fixture)]);
}
export const counter = 'class Counter {constructor(/*#double*/value){this.value=value;} Add(/*#double*/delta)/*#double*/{this.value+=delta;return this.value;} Self()/*#Counter*/{return this;}}';

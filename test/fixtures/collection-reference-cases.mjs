// Independent semantic probes. Expected values describe JavaScript/C# identity,
// never the compiler's current C++ copies. Each probe owns fresh state.
export const collectionCases = [];
const Add = (name, methods, expected) => collectionCases.push({ name, methods, expected });
const Local = (name, body, expected) => Add(name, { Run: 'function()/*#int*/{' + body + '}' }, expected);

for (const [label, type, literal] of [
    ['Array', 'int[]', '[0]'],
    ['List', 'List<int>', '[0]'],
    ['Dictionary', 'Dictionary<int,int>', '{0:0}']
]) {
    Add(label + 'Parameter', {
        Change: 'function(/*#' + type + '*/a){a[0]=7;}',
        Run: 'function()/*#int*/{var /*#' + type + '*/a=' + literal + ';Change(a);return a[0];}'
    }, 7);
    Local(label + 'LocalAlias', 'var /*#' + type + '*/a=' + literal + ';var /*#' + type + '*/b=a;b[0]=7;return a[0];', 7);
    Local(label + 'Assignment', 'var /*#' + type + '*/a=' + literal + ';var /*#' + type + '*/b=' + literal + ';b=a;b[0]=7;return a[0];', 7);
    Add(label + 'Return', {
        Identity: 'function(/*#' + type + '*/a)/*#' + type + '*/{return a;}',
        Run: 'function()/*#int*/{var /*#' + type + '*/a=' + literal + ';var /*#' + type + '*/b=Identity(a);b[0]=7;return a[0];}'
    }, 7);
    Add(label + 'RebindPreservesCaller', {
        Change: 'function(/*#' + type + '*/a){a=' + literal + ';a[0]=9;}',
        Run: 'function()/*#int*/{var /*#' + type + '*/a=' + literal + ';Change(a);return a[0];}'
    }, 0);
    Add(label + 'ReturnLocalLifetime', {
        Make: 'function()/*#' + type + '*/{var /*#' + type + '*/a=' + literal + ';return a;}',
        Run: 'function()/*#int*/{var /*#' + type + '*/a=Make();a[0]=7;return a[0];}'
    }, 7);
    Local(label + 'SharedIdentity', 'var /*#' + type + '*/a=' + literal + ';var /*#' + type + '*/b=a;if(a===b)return 1;return 0;', 1);
    Local(label + 'NullRebinding', 'var /*#' + type + '*/a=' + literal + ';var /*#' + type + '*/b=a;a=null;b[0]=7;if(a===null)return b[0];return -1;', 7);
    const empty = label === 'Dictionary' ? '{}' : '[]';
    Local(label + 'EmptyIsNotNull', 'var /*#' + type + '*/a=' + empty + ';if(a!==null)return 1;return 0;', 1);
    Local(label + 'FreshEmptyIdentity', 'var /*#' + type + '*/a=' + empty + ';var /*#' + type + '*/b=' + empty + ';if(a!==b)return 1;return 0;', 1);
    Add(label + 'NullDefault', {
        IsNull: 'function(/*#' + type + '*/a=null)/*#int*/{if(a===null)return 1;return 0;}',
        Run: 'function()/*#int*/{var /*#' + type + '*/a=' + empty + ';return IsNull()*10+IsNull(a);}'
    }, 10);
}

Add('NestedParameter', {
    Change: 'function(/*#int[][]*/a){a[0][0]=7;}',
    Run: 'function()/*#int*/{var /*#int[][]*/a=[[0]];Change(a);return a[0][0];}'
}, 7);
Add('SameOuterArgument', {
    Change: 'function(/*#int[][]*/a,/*#int[][]*/b)/*#int*/{a[0][0]=7;return b[0][0];}',
    Run: 'function()/*#int*/{var /*#int[][]*/a=[[0]];return Change(a,a);}'
}, 7);
Local('RowLocalAlias', 'var /*#int[][]*/a=[[0]];var /*#int[]*/row=a[0];row[0]=7;return a[0][0];', 7);
Local('RepeatedRow', 'var /*#int[]*/row=[0];var /*#int[][]*/a=[row,row];a[0][0]=7;return a[1][0];', 7);
Local('ReplaceRow', 'var /*#int[]*/row=[0];var /*#int[][]*/a=[[1]];a[0]=row;row[0]=7;return a[0][0];', 7);
Local('DictionaryArrayValues', 'var /*#int[]*/row=[0];var /*#Dictionary<int,int[]>*/a={0:row,1:row};a[0][0]=7;return a[1][0];', 7);
Local('ListArrayElement', 'var /*#int[]*/row=[0];var /*#List<int[]>*/a=[];a./*#List*/push(row);row[0]=7;return a[0][0];', 7);
Local('RowSurvivesGrowth', `var /*#List<int[]>*/a=[[0]];
    var /*#int[]*/row=a[0];
    for(var /*#int*/i=0;i<4096;i++){a./*#List*/push(/*#int[]*/[1]);}
    row[0]=7;return a[0][0];`, 7);
Local('RowSurvivesReplacement', 'var /*#int[]*/original=[0];var /*#int[][]*/a=[original];var /*#int[]*/row=a[0];a[0]=[9];row[0]=7;return original[0]*10+a[0][0];', 79);
Local('DifferentArrayIdentity', 'var /*#int[]*/a=[0];var /*#int[]*/b=[0];if(a===b)return 1;return 0;', 0);
Local('DifferentListIdentity', 'var /*#List<int>*/a=[0];var /*#List<int>*/b=[0];if(a===b)return 1;return 0;', 0);
Local('DifferentDictionaryIdentity', 'var /*#Dictionary<int,int>*/a={0:0};var /*#Dictionary<int,int>*/b={0:0};if(a===b)return 1;return 0;', 0);
Local('BooleanArrayAlias', 'var /*#bool[]*/a=[false];var /*#bool[]*/b=a;b[0]=true;if(a[0])return 1;return 0;', 1);
Local('StringDictionaryAlias', 'var /*#Dictionary<string,int>*/a={x:0};var /*#Dictionary<string,int>*/b=a;b["x"]=7;return a["x"];', 7);
Local('MixedNestedCollections', 'var /*#int[]*/row=[0];var /*#Dictionary<int,int[]>*/dict={0:row};var /*#List<Dictionary<int,int[]>>*/items=[dict];items[0][0][0]=7;return row[0];', 7);
Local('RemovedDictionaryRowLives', 'var /*#int[]*/row=[0];var /*#Dictionary<int,int[]>*/dict={0:row};var /*#int[]*/saved=dict[0];/*#Dictionary*/delete dict[0];saved[0]=7;return row[0];', 7);
Add('ReturnRowLifetime', {
    Make: 'function()/*#int[]*/{var /*#int[][]*/a=[[0]];return a[0];}',
    Run: 'function()/*#int*/{var /*#int[]*/row=Make();row[0]=7;return row[0];}'
}, 7);
Add('ListParameterRebinding', {
    Change: 'function(/*#List<int>*/a){a=[9];a[0]=7;}',
    Run: 'function()/*#int*/{var /*#List<int>*/a=[0];Change(a);return a[0];}'
}, 0);

export const collectionClass = {
    annotatedSource: `export default function(){
        function Holder(input){this.Items=input;}
        Holder.prototype.Change=function(){this.Items[0]=7;};
        return Holder;
    }`,
    metadata: { className: 'Holder', types: { input: 'int[]', Items: 'int[]' } }
};

export function RunCollectionCase(probe) {
    const declarations = Object.entries(probe.methods).map(([name, source]) => source.replace(/^function/, 'function ' + name)).join('\n');
    return Function(declarations + '\nreturn Run();')();
}

export function RunCollectionClass() {
    const Holder = Function(collectionClass.annotatedSource.replace('export default function()', 'return (function()') + ')();')();
    const input = [0];
    const holder = new Holder(input);
    holder.Change();
    return input[0];
}

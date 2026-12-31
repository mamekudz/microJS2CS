const bodies = {
    RegexEscapedLineSource: 'const /*#value*/out=[];for(const /*#value*/c of [10,13,0x2028,0x2029]){const /*#value*/r=new RegExp(String.fromCharCode(92,c));out.push([r.source,r.test(String.fromCharCode(c)),new RegExp(r.source).test(String.fromCharCode(c))]);}return out;',

    RegexLikeConstructor: 'const /*#value*/p={[Symbol.match]:true,source:"(a)",flags:"g"};const /*#value*/r=new RegExp(p);return [r.source,r.flags,r.exec("ba"),new RegExp(p,"m").flags];',

    RegexMetadataMutation: 'const /*#value*/m=/a/.exec("ba");m.index=7;m.extra="x";delete m.input;return [m.index,m.input,m.extra,Object.keys(m)];',
    RegexAllTag: 'return [typeof RegExp,Object.prototype.toString.call("a".matchAll(/a/g))];',
    RegexWhitespace: 'return ["a\\u00a0b\\ufeff".match(/\\s/g),"a\\u2028b".match(/./g),"a\\u2028b".match(/a.b/s)];',
    RegexLastIndexCoercion: 'const /*#value*/r=/a/g;r.lastIndex="1";const /*#value*/a=r.exec("ba");r.lastIndex=NaN;return [a,r.test("a"),r.lastIndex];',

    RegexExec: 'const /*#value*/r=/(a+)(b)?/;const /*#value*/m=r.exec("zaaa");return [m,m.index,m.input,m.groups,Object.keys(m),Object.hasOwn(m,"index"),r.lastIndex];',
    RegexGlobal: 'const /*#value*/r=/a/g;const /*#value*/a=r.exec("aba");const /*#value*/i=r.lastIndex;const /*#value*/b=r.exec("aba");const /*#value*/j=r.lastIndex;return [a,i,b,j,r.exec("aba"),r.lastIndex];',
    RegexSticky: 'const /*#value*/r=/a/y;r.lastIndex=1;const /*#value*/a=r.exec("ba");const /*#value*/i=r.lastIndex;r.lastIndex=0;return [a,i,r.test("ba"),r.lastIndex];',
    RegexIndex: 'const /*#value*/r=/a/g;r.lastIndex=-3;const /*#value*/a=r.test("a");r.lastIndex=1.8;const /*#value*/b=r.test("ba");r.lastIndex=Infinity;const /*#value*/c=r.exec("a");return [a,b,c,r.lastIndex];',
    RegexNoGlobal: 'const /*#value*/r=/a/;r.lastIndex=100;return [r.test("a"),r.lastIndex,r.exec("z"),r.lastIndex];',
    RegexEmptyExec: 'const /*#value*/r=/(?:)/g;return [r.exec("x"),r.lastIndex,r.exec("x"),r.lastIndex];',
    RegexMatch: 'return ["aba".match(/a/g),"xy".match(/a/g),"aba".match(/(a)(b)?/),"".match(),"a".match("a"),"null".match(null)];',
    RegexSearch: 'const /*#value*/r=/a/g;r.lastIndex=7;const /*#value*/s="ba".search(r);return [s,r.lastIndex,"ba".search("a"),"ba".search(),"x".search("z")];',
    RegexSearchNegativeZero: 'const /*#value*/r=/a/g;r.lastIndex=-0;const /*#value*/i="ba".search(r);return [i,1/r.lastIndex];',
    RegexAll: 'const /*#value*/r=/(a)(b)?/g;r.lastIndex=1;const /*#value*/it="zaba".matchAll(r);r.lastIndex=0;const /*#value*/a=Array.from(it);return [a,a[0].index,a[1].index,r.lastIndex,Array.from(it)];',
    RegexAllEmpty: 'const /*#value*/r=/(?:)/g;return [Array.from("ab".matchAll(r)),Array.from("".matchAll()),r.lastIndex];',
    RegexAllFallback: 'return [Array.from("aba".matchAll("a")),Array.from("xy".matchAll()),Array.from("null".matchAll(null))];',
    RegexAllDirect: 'const /*#value*/r=/a/;return Array.from(r[Symbol.matchAll]("aba"));',
    RegexFlags: 'const /*#value*/r=new RegExp("a","ysmig");return [r.source,r.flags,r.global,r.sticky,r.dotAll,r.multiline,r.ignoreCase,r.unicode,r.hasIndices,Object.prototype.toString.call(r)];',
    RegexClone: 'const /*#value*/r=/a/g;r.lastIndex=2;const /*#value*/copy=new RegExp(r);return [RegExp(r)===r,copy===r,copy.lastIndex,copy.source,copy.flags,new RegExp(r,"m").flags];',
    RegexText: 'return [new RegExp().source,new RegExp("a/b\\n").source,/a\\/b/.source,/a/g.toString(),""+/a/g];',
    RegexUTF16: 'const /*#string*/s=String.fromCharCode(0xD800,65,0xD83D,0xDE00);return [s.match(/./g),s.search("A"),Array.from(s.matchAll(/(?:)/g)).length,s.replace(/./g,"x"),s.split(/(?:)/)];',
    RegexReplace: 'return ["aba".replace(/(a)(b)?/g,"[$&:$1:$2:$$:$`:$\']"),"aba".replace(/(a)(b)?/g,"$01-$12-$99-$0"),"aba".replace(/z/g,"X")];',
    RegexReplaceCallback: 'let count=0;const /*#value*/r=/(a)(b)?/g;const /*#string*/s="aba".replace(r,function(/*#value*/m,/*#value*/a,/*#value*/b,/*#value*/i,/*#value*/text){count++;return "["+m+":"+a+":"+b+":"+i+":"+text+":"+r.lastIndex+"]";});return [s,count,r.lastIndex];',
    RegexReplaceMutation: 'const /*#value*/r=/a/g;let count=0;const /*#value*/s="aaa".replace(r,()=>{count++;r.lastIndex=9;return "x";});return [s,count,r.lastIndex];',
    RegexReplaceEmpty: 'return ["ab".replace(/(?:)/g,"-"),"".replace(/(?:)/g,"-"),"ab".replace(/(?:)/,"-")];',
    RegexLiteralReplace: 'return ["aba".replace("a","[$$:$&:$`:$\':$1]"),"aba".replace("", "-"),"undefined".replace(undefined,"x"),"null".replace(null,"x"),"abc".replace("z",7)];',
    RegexLiteralCallback: 'let count=0;const /*#value*/a="aba".replace("b",function(/*#value*/m,/*#value*/i,/*#value*/s){count++;return [m,i,s].join(":");});const /*#value*/b="aba".replace("z",()=>{count++;return "x";});return [a,b,count];',
    RegexCoercion: 'let /*#string*/trace="";const /*#value*/s={toString:function(){trace+="s";return "z";}};const /*#value*/r={toString:function(){trace+="r";return "x";}};const /*#value*/value="abc".replace(s,r);return [value,trace];',
    RegexSplit: 'const /*#value*/r=/(,)|(x)/g;r.lastIndex=8;return ["a,bxc,".split(r),r.lastIndex,"a,b,c".split(/(,)/,3),"a".split(/a/,0),"".split(/a/),"".split(/(?:)/),"ab".split(/(?:)/)];',
    RegexSplitNegativeLimit: 'return ["a,b".split(/,/, -1),"a,b".split(/,/,null),"a,b".split(/,/,1)];',
    RegexMatchHookIdentity: 'const /*#value*/r=/a/;const /*#value*/s=/b/;return [r.exec===s.exec,r[Symbol.match]===s[Symbol.match],r[Symbol.match]("ba")];',
    RegexMatrix: `const /*#value*/patterns=${JSON.stringify(['','a','a|b','ab|a','a*','a+?','a?b','a{1,3}','a{0,2}?','(a|b)+','(a(b)?)+','(a?)*','(a?)+','(?:a|)b','[a-c]+','[^a]','[^]','[]','\\d+','\\D','\\w+','\\s+','^a$','a$','(a)|(b)','(a*)*','\\b(a)\\b','a.*b'])};const /*#value*/inputs=${JSON.stringify(['','a','b','ab','ba','aaa','abab','aac','zabz','a\n','1 2',' x ','\r\n','\ud800'])};const /*#value*/out=[];for(const /*#value*/p of patterns){for(const /*#value*/s of inputs){const /*#value*/r=new RegExp(p);const /*#value*/m=r.exec(s);out.push(m===null?null:[m,m.index,m.input]);}}return out;`,
    RegexFlagMatrix: 'return ["Z_a".match(/[Z-a]/gi),"AaZz".match(/[a-z]/gi),"a\\nb".match(/^b/m),"a\\nb".match(/a.b/s),"x\\r\\ny".match(/^/gm),"a\\nb".match(/./g)];'
};
export const regexpMethods=Object.fromEntries(Object.entries(bodies).map(([name,body])=>[name,'function()/*#value*/{'+body+'}']));
export const regexpRejected={
    RegexInvalidFlags:'function()/*#value*/{return new RegExp("a","gg");}',
    RegexUnicodeFlags:'function()/*#value*/{return new RegExp("a","u");}',
    RegexInvalidPattern:'function()/*#value*/{return new RegExp("(");}',
    RegexBackreference:'function()/*#value*/{return new RegExp("(a)\\\\1");}',
    RegexNonGlobalAll:'function()/*#value*/{return "a".matchAll(/a/);}',
    RegexWorkLimit:'function()/*#value*/{return /a*/.test("a".repeat(500));}',
    RegexASCII:'function()/*#value*/{return /a/i.test("ä");}',
    RegexReadonly:'function()/*#value*/{const /*#value*/r=/a/;r.source="b";return r;}'
};
export const regexpReasons={RegexInvalidFlags:/Unsupported Swift RegExp flags/,RegexUnicodeFlags:/Unsupported Swift RegExp flags/,RegexInvalidPattern:/Invalid Swift RegExp/,RegexBackreference:/Unsupported Swift RegExp escape/,RegexNonGlobalAll:/matchAll requires global flag/,RegexWorkLimit:/Swift RegExp work limit/,RegexASCII:/Swift RegExp ignoreCase requires ASCII/,RegexReadonly:/Swift RegExp property is read-only/};

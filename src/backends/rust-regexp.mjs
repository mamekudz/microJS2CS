// Compile a bounded UTF-16 regular-expression grammar into runtime nodes.
// Unsupported ECMAScript constructs fail before Rust is emitted.
export function CompileRustRegExp(pattern,flags,fail) {
    if(!/^(?:g)?$/.test(flags))fail('RUST_REGEXP_FLAGS',flags);
    let at=0,groups=0;
    const q=n=>'mu_js::RegexNode::'+n;
    function escaped(){
        if(at>=pattern.length)fail('RUST_REGEXP_SYNTAX');const c=pattern[at++];
        if(c==='d')return [[48,57]];
        if(c==='w')return [[48,57],[65,90],[95,95],[97,122]];
        if(c==='s')return [[9,13],[32,32],[160,160],[5760,5760],[8192,8202],[8232,8233],[8239,8239],[8287,8287],[12288,12288],[65279,65279]];
        if(/[A-Za-z0-9]/.test(c)&&!['n','r','t','f','v','x','u'].includes(c))fail('RUST_REGEXP_ESCAPE',c);
        if(c==='x'||c==='u'){const count=c==='x'?2:4,hex=pattern.slice(at,at+count);if(!new RegExp('^[0-9a-fA-F]{'+count+'}$').test(hex))fail('RUST_REGEXP_SYNTAX');at+=count;const n=parseInt(hex,16);return [[n,n]];}
        const n=({n:10,r:13,t:9,f:12,v:11})[c]??c.charCodeAt(0);return [[n,n]];
    }
    function sequence(){const nodes=[];while(at<pattern.length&&!')|'.includes(pattern[at])){
        const atomStart=at;let c=pattern[at++],node;
        if(c==='('){let group=++groups;if(pattern.slice(at,at+2)==='?:'){at+=2;groups--;group=0;}else if(pattern[at]==='?')fail('RUST_REGEXP_LOOKAROUND');node=alternate();if(pattern[at++]!==')')fail('RUST_REGEXP_SYNTAX');if(group)node=q('Group('+group+',Box::new('+node+'))');}
        else if(c==='['){let negated=false;if(pattern[at]==='^'){negated=true;at++;}const ranges=[];while(at<pattern.length&&pattern[at]!==']'){const ch=pattern[at++];let part=ch==='\\'?escaped():[[ch.charCodeAt(0),ch.charCodeAt(0)]];if(part.length===1&&pattern[at]==='-'&&pattern[at+1]!==']'){at++;const end=pattern[at++];const stop=end==='\\'?escaped():[[end.charCodeAt(0),end.charCodeAt(0)]];if(stop.length!==1||part[0][0]>stop[0][0])fail('RUST_REGEXP_RANGE');part=[[part[0][0],stop[0][0]]];}ranges.push(...part);}if(pattern[at++]!==']')fail('RUST_REGEXP_SYNTAX');node=q('Class(vec!['+ranges.map(([a,b])=>'('+a+','+b+')').join(',')+'],'+negated+')');}
        else if(c==='\\')node=q('Class(vec!['+escaped().map(([a,b])=>'('+a+','+b+')').join(',')+'],false)');
        else if(c==='.')node=q('Any');else if(c==='^')node=q('Start');else if(c==='$')node=q('End');
        else if('*+?{}'.includes(c))fail('RUST_REGEXP_SYNTAX');else node=q('Class(vec![('+c.charCodeAt(0)+','+c.charCodeAt(0)+')],false)');
        if(('*+?{'.includes(pattern[at]??'!'))&&(node.includes('RegexNode::Group')||new RegExp('^(?:'+pattern.slice(atomStart,at)+')$').test('')))fail('RUST_REGEXP_REPEATED_GROUP');
        if('*+?'.includes(pattern[at]??'!')){const quant=pattern[at++];let lazy=false;if(pattern[at]==='?'){at++;lazy=true;}node=q('Repeat(Box::new('+node+'),'+(quant==='+'?1:0)+','+(quant==='?'?'Some(1)':'None')+','+lazy+')');}
        else if(pattern[at]==='{'){const match=/^\{(\d+)(?:,(\d*)?)?\}/.exec(pattern.slice(at));if(!match)fail('RUST_REGEXP_QUANTIFIER');at+=match[0].length;const min=Number(match[1]),max=match[0].includes(',')?(match[2]?Number(match[2]):null):min;if(min>1024||(max!==null&&(max<min||max>1024)))fail('RUST_REGEXP_QUANTIFIER');let lazy=false;if(pattern[at]==='?'){at++;lazy=true;}node=q('Repeat(Box::new('+node+'),'+min+','+(max===null?'None':'Some('+max+')')+','+lazy+')');}
        nodes.push(node);
    }return q('Sequence(vec!['+nodes.join(',')+'])');}
    function alternate(){const branches=[sequence()];while(pattern[at]==='|'){at++;branches.push(sequence());}return branches.length===1?branches[0]:q('Alternative(vec!['+branches.join(',')+'])');}
    const tree=alternate();if(at!==pattern.length)fail('RUST_REGEXP_SYNTAX');return 'mu_js::regexp('+tree+','+groups+','+flags.includes('g')+')';
}

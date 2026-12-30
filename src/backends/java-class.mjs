import {JavaType, JavaFrom, JavaTo, JavaText} from './java.mjs';

/** Emit class factories and bound methods as members of a host Java class. */
export function EmitJavaClass({className,constructor,fields,methods,types,context,read,convert,fail}) {
    const resolve=type=>type?.startsWith('const ')?'const '+(context.javaTypes?.[type.slice(6)]??type.slice(6)):(context.javaTypes?.[type]??type);
    types=Object.fromEntries(Object.entries(types).map(([name,type])=>[name,resolve(type)]));
    context={...context,javaClassFields:Object.fromEntries(Object.entries(context.javaClassFields??{}).map(([name,fields])=>[name,Object.fromEntries(Object.entries(fields).map(([name,type])=>[name,resolve(type)]))]))};
    const output=[],instance=[],statics=[],instanceMethods=[],staticMethods=[];
    for(const [name,field] of fields){
        if(!types[name])fail('MISSING_FIELD_TYPE',name);
        const target=field.static?statics:instance;
        target.push('muObject.set('+JavaText(name)+','+(field.constructor&&!field.declaration?'MuJs.UNDEFINED':'MuJs.defaultValue('+JSON.stringify(types[name])+')')+');');
        if(field.value!==null && (field.static || !field.constructor)){
            const helper='mu_'+className+'_field_'+name;
            output.push(convert('Value','function()/*#'+types[name].replace(/^const /,'')+'*/{return '+field.value+';}',{...context,javaInternal:true,javaValueName:helper,javaStaticInitialization:field.static}));
            target.push('muObject.set('+JavaText(name)+','+helper+'(muObject,muArgs));');
        }
    }
    for(const [name,method] of methods){
        const inner='mu_'+className+'_'+name+'_value';
        output.push(convert(name,method.source,{...context,javaValueName:inner,javaExportName:className+'_'+name,javaReceiver:!method.static}));
        (method.static?staticMethods:instanceMethods).push('muObject.set('+JavaText(name)+',MuJs.bound(muObject, '+ '(muSelf, muValues) -> '+inner+'(muSelf,muValues)));');
    }
    const initName='mu_'+className+'_constructor_value';
    const ctorSource='function'+read(constructor).slice(read(constructor).indexOf('('));
    output.push(convert('Constructor',ctorSource,{...context,javaInternal:true,javaValueName:initName}));
    output.push('private static final class Mu_'+className+'_Statics { static final MuJs.Value VALUE = create(); private static MuJs.Value create() { final MuJs.Value muObject=MuJs.object(); final MuJs.Value[] muArgs=new MuJs.Value[0]; '+staticMethods.concat(statics).join('\n')+' return muObject; } }');
    output.push('public static MuJs.Value mu_'+className+'_statics() {return Mu_'+className+'_Statics.VALUE;}');
    output.push('public static MuJs.Value mu_'+className+'_new_value(final MuJs.Value... muArgs) { final MuJs.Value muObject=MuJs.object(); '+instanceMethods.concat(instance).join('\n')+' '+initName+'(muObject,muArgs); return muObject; }');
    const parameters=constructor.params.map(p=>{const id=p.type==='AssignmentPattern'?p.left:p;const prefix=read(constructor).slice(0,id.start-constructor.start);return {name:id.name,type:types[id.name]??prefix.match(/\/\*#([^*]+)\*\/\s*$/)?.[1]??'double'};});
    output.push('public static MuJs.Value mu_'+className+'_new('+parameters.map((p,i)=>JavaType(p.type)+' muArg'+i).join(',')+') { '+JavaTo('mu_'+className+'_new_value('+parameters.map((p,i)=>JavaFrom('muArg'+i,p.type)).join(',')+')',className)+' }');
    return output.join('\n');
}

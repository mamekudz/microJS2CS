import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import gulp from 'gulp';
import {Generate} from 'gulp-mu-vary/core';
import Filter from 'gulp-mu-build-filter';
import Cleanup from 'gulp-mu-js-cleanup';
import Vinyl from 'vinyl';
import {GetTaskRunContext,Log,ReportProgress} from 'gulp-mu-gulp-api';

export async function verify() {
    assert.equal(GetTaskRunContext().reason, 'manual');
    const variants=Generate({Small:{value:2},Large:{value:4}}, '/* note */ var result = <value/>;\nconsole.log("debug");', {format:'text'});
    for (const [name,expected] of [['Small',2],['Large',4]]) {
        const source='/*-- @<BUILD_ONLY_AT_RELEASES:Development --*/\nthrow Error("debug only");\n/*-- @>BUILD_ONLY_AT_RELEASES --*/\n'+variants[name];
        const selected=Filter({text:source,release:'Production'});
        const stream=Cleanup(true);
        stream.end(new Vinyl({path:'/fixture.js',contents:Buffer.from(selected)}));
        const files=[]; for await(const file of stream) files.push(file);
        assert.equal(files.length,1);
        const context={}; runInNewContext(files[0].contents.toString(),context);
        assert.equal(context.result,expected);
        assert.doesNotMatch(files[0].contents.toString(),/console\.log|debug only/);
    }
    ReportProgress(1,'Verified'); Log('WATCHER_COMBINATION_OK');
}
export default gulp.series(verify);

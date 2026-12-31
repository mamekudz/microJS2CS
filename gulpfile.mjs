import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { InstallStringExtensions } from "gulp-mu-gulp-api";
import { ConvertMethod } from "gulp-mu-js2xxl";
import { Meter } from "./demos/Meter.mjs";
import { BuildManual } from "./dev/manual.mjs";

InstallStringExtensions();
const ROOT = dirname(fileURLToPath(import.meta.url));

function _ReadCurrentRelease() {
    const history = JSON.parse(readFileSync(join(ROOT, "RELEASES.json"), "utf8"));
    const release = history.releases?.[0];
    if (!release) throw new Error("RELEASES.json contains no release entries.");
    return release;
}

function _GetVersionString(_release = _ReadCurrentRelease()) {
    return _release.main + "." + _release.minor + "." + _release.revision;
}

export const µI18xContext = {
    project: "microJS2XXL",
    version: _GetVersionString()
};

function _Run(_command, _args, _maxStatus = 0) {
    const result = spawnSync(_command, _args, { cwd: ROOT, stdio: "inherit", windowsHide: true });
    if (result.error) throw result.error;
    if (result.status === null || result.status > _maxStatus) {
        throw new Error(_command + " exited with status " + result.status);
    }
}

export async function Demo() {
    const directory = join(ROOT, "build", "demo");
    await mkdir(directory, { recursive: true });
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile(join(directory, "Meter.cs"), "public class Meter {\n" + method + "\n}\n");
    console.log("Meter.Scale(3) =", new Meter().Scale(3), "| build/demo/Meter.cs");
}

export async function Manual() {
    await BuildManual();
}

export async function ProjectInit() {
    _Run(process.execPath, [join(ROOT, "dev", "project-init.mjs")]);
}

ProjectInit.displayName = "project:init";
ProjectInit.µDisplayName = 'Initialize project V<version/><context="µDisplayName"/>'.i18xRegister();
ProjectInit.µDescription = 'Install npm dependencies and download missing pinned Swift, Rust and Go toolchains.<context="µDescription"/>'.i18xRegister();
ProjectInit.µGroup = 'Maintenance<context="µGroup"/>'.i18xRegister();
ProjectInit.µExecutionConcurrency = false;



function _Git(_args) {
    if (!existsSync(join(ROOT, ".git"))) throw new Error("Initialize the project repository first.".i18xTrans());
    _Run("git", _args);
}

export async function GitStatus() {
    _Git(["status", "--short", "--branch"]);
}

export async function GitCommit() {
    const parameters = JSON.parse(process.env.MICROGULP_PARAMS || "{}");
    const message = String(parameters.message || process.env.MICROGULP_PARAM_MESSAGE || "").trim();
    if (!message) throw new Error("Enter a commit message.".i18xTrans());
    _Git(["commit", "-m", message]);
}

export async function GitPush() {
    _Git(["push"]);
}

GitCommit.µParameters = [{
    id: "message", type: "textarea", label: "Commit message<context=\"parameter label\"/>".i18xRegister(),
    validate: { required: true }
}];

Demo.displayName = "demo:build";
Demo.µDisplayName = 'Build demo<context="µDisplayName"/>'.i18xRegister();
Demo.µGroup = 'Demo<context="µGroup"/>'.i18xRegister();

Manual.displayName = "docs:manual";
Manual.µDisplayName = 'Build manual<context="µDisplayName"/>'.i18xRegister();
Manual.µGroup = 'Documentation<context="µGroup"/>'.i18xRegister();



GitStatus.displayName = "git:status";
GitStatus.µDisplayName = 'Show status<context="µDisplayName"/>'.i18xRegister();
GitStatus.µGroup = 'Git<context="µGroup"/>'.i18xRegister();

GitCommit.displayName = "git:commit";
GitCommit.µDisplayName = 'Commit staged changes<context="µDisplayName"/>'.i18xRegister();
GitCommit.µGroup = 'Git<context="µGroup"/>'.i18xRegister();

GitPush.displayName = "git:push";
GitPush.µDisplayName = 'Push commits<context="µDisplayName"/>'.i18xRegister();
GitPush.µGroup = 'Git<context="µGroup"/>'.i18xRegister();

// Shared NAS mirror entry point (µGulp NASBU contract v1).
export async function NASBU() {
    const { RunNasBackup } = await import("./tools/nasbu/Mirror.mjs");
    const { fileURLToPath } = await import("node:url");
    return RunNasBackup(fileURLToPath(new URL(".", import.meta.url)));
}
NASBU.µGlobalTask = { id: "NASBU", title: "NAS mirror", contract: "nas-mirror-v1" };
NASBU.µDisplayName = 'Mirror project to NAS V<version/><context="µDisplayName"/>'.i18xRegister();
NASBU.µDescription = 'Mirror project files, including private local state, and delete obsolete destination files. Uses the shared NAS base folder.<context="µDescription"/>'.i18xRegister();
NASBU.µExecutionConcurrency = false;
NASBU.µParameters = [
    { id: "basePath", type: "folder", required: true, label: 'NAS base folder<context="task parameter"/>'.i18xRegister(), default: "Z:\\Projects" },
    { id: "dryRun", type: "boolean", label: 'Preview only<context="task parameter"/>'.i18xRegister(), default: false }
];

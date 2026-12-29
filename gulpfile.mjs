import { spawnSync } from "node:child_process";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { InstallStringExtensions } from "gulp-mu-gulp-api";
import { ConvertMethod } from "gulp-mu-js2xxl";
import { Meter } from "./demos/Meter.mjs";
import { BuildManual } from "./dev/manual.mjs";

InstallStringExtensions();
export const µI18xContext = { project: "microJS2XXL" };
const ROOT = dirname(fileURLToPath(import.meta.url));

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

export async function BackupToNas() {
    const source = await realpath(ROOT);
    const destination = await realpath(process.env.MU_NAS_BACKUP || "Z:\\Projects\\microJS2XXL");
    for (const [parent, child] of [[source, destination], [destination, source]]) {
        const path = relative(parent, child);
        if (!isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep)) {
            throw new Error("Backup directories must be separate.".i18xTrans());
        }
    }
    _Run("robocopy", [source, destination, "/E", "/XJ", "/R:2", "/W:1", "/NP",
        "/XD", "node_modules", ".microgulp", "build", "/XF", "Thumbs.db", ".DS_Store"], 7);
}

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

BackupToNas.displayName = "backup:nas";
BackupToNas.µDisplayName = 'Back up to NAS<context="µDisplayName"/>'.i18xRegister();
BackupToNas.µGroup = 'Maintenance<context="µGroup"/>'.i18xRegister();

GitStatus.displayName = "git:status";
GitStatus.µDisplayName = 'Show status<context="µDisplayName"/>'.i18xRegister();
GitStatus.µGroup = 'Git<context="µGroup"/>'.i18xRegister();

GitCommit.displayName = "git:commit";
GitCommit.µDisplayName = 'Commit staged changes<context="µDisplayName"/>'.i18xRegister();
GitCommit.µGroup = 'Git<context="µGroup"/>'.i18xRegister();

GitPush.displayName = "git:push";
GitPush.µDisplayName = 'Push commits<context="µDisplayName"/>'.i18xRegister();
GitPush.µGroup = 'Git<context="µGroup"/>'.i18xRegister();

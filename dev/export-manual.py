"""Populate the native contents field and export the same Writer layout twice."""
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path

import uno
from com.sun.star.connection import NoConnectException
from com.sun.star.beans import PropertyValue


def _Property(_name, _value):
    return PropertyValue(_name, 0, _value, 0)


def _Export(_desktop, _path, _version):
    document = _desktop.loadComponentFromURL(_path.as_uri(), "_blank", 0, (_Property("Hidden", True),))
    if document is None:
        raise ValueError("LibreOffice could not load " + str(_path))
    try:
        search = document.createSearchDescriptor()
        search.SearchString = "+++VERSION+++"
        found = document.findFirst(search)
        replacements = 0
        while found is not None:
            replacements += 1
            found.String = _version
            found = document.findFirst(search)
        if replacements == 0 or _version not in "\n".join(document.Text.String.splitlines()[:12]):
            raise ValueError("Manual version does not match RELEASES.json: " + str(_path))
        indexes = document.getDocumentIndexes()
        if indexes.Count != 1:
            raise ValueError("Expected one native table of contents")
        index = indexes.getByIndex(0)

        # Refresh again after the generated entries have been laid out.
        for _ in range(2):
            pageCount = document.CurrentController.PageCount
            if pageCount < 1:
                raise ValueError("Writer could not paginate the manual")
            index.update()
        for suffix, writerFilter in [(".docx", "Office Open XML Text"), (".pdf", "writer_pdf_Export")]:
            output = _path.parent / "export" / (_path.stem + suffix)
            document.storeToURL(output.as_uri(), (_Property("FilterName", writerFilter),))
    finally:
        document.close(True)


def _Build(_office, _directory, _version):
    pipe = "microjs2xxl_" + uuid.uuid4().hex
    connection = "pipe,name=" + pipe + ";urp;"
    command = [_office, "-env:UserInstallation=" + (_directory / "profile").as_uri(),
               "--headless", "--norestore", "--accept=" + connection + "StarOffice.ServiceManager"]
    for attempt in range(2):
        try:
            _RunOffice(command, connection, _directory, _version)
            return
        except ChildProcessError:
            if attempt:
                raise


def _RunOffice(_command, _connection, _directory, _version):
    with subprocess.Popen(_command, env={**os.environ, "SAL_DISABLESKIA": "1"}) as process:
        context = uno.getComponentContext()
        resolver = context.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", context)
        desktop = None
        try:
            for _ in range(200):
                try:
                    remote = resolver.resolve("uno:" + _connection + "StarOffice.ComponentContext")
                    break
                except NoConnectException:
                    if process.poll() is not None:
                        raise ChildProcessError(f"LibreOffice exited during startup ({process.returncode})")
                    time.sleep(0.1)
            else:
                raise TimeoutError("LibreOffice did not start")
            desktop = remote.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", remote)
            (_directory / "export").mkdir()
            for source in sorted(_directory.glob("*.docx")):
                _Export(desktop, source, _version)
        finally:
            if desktop is not None:
                desktop.terminate()
            else:
                process.terminate()


if __name__ == "__main__":
    _Build(sys.argv[1], Path(sys.argv[2]), sys.argv[3])

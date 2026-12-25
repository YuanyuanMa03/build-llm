"""Run the repository's own fixed examples and record visible changes for offline replay."""
import hashlib
import io
import json
import subprocess
import sys
from contextlib import redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def display(value):
    if isinstance(value, np.ndarray):
        return np.array2string(value, threshold=16, edgeitems=2, precision=5)
    if isinstance(value, np.generic):
        value = value.item()
    if isinstance(value, float):
        return f"{value:.7g}"
    if isinstance(value, (int, str, list, tuple, dict)):
        return str(value)
    if isinstance(value, np.random.Generator):
        return f"Generator({type(value.bit_generator).__name__})"


def record(example):
    filename = f"lesson-{example['id']}.py"
    code = compile(example["code"], filename, "exec")
    steps = []
    stdout = io.StringIO()
    frames = {}

    def trace(frame, event, arg):
        # Ignore NumPy internals and the implicit loops in comprehensions.
        name = frame.f_code.co_name
        if frame.f_code.co_filename != filename or (name.startswith("<") and name != "<module>"):
            return None
        if event not in ("return", "line"):
            return trace
        line, last = frames.get(frame, (None, {}))
        values = {k: display(v) for k, v in frame.f_locals.items() if not k.startswith("_")}
        if line is not None:
            changes = {k: v for k, v in values.items() if v is not None and last.get(k) != v}
            if event == "return" and arg is not None:
                changes["return"] = display(arg)
            output = stdout.getvalue()
            stdout.seek(0)
            stdout.truncate()
            if changes or output:
                steps.append({"line": line, "changes": changes, "output": output})
        if event == "line":
            frames[frame] = (frame.f_lineno, values)
        else:
            frames.pop(frame, None)
        return trace

    with redirect_stdout(stdout):
        sys.settrace(trace)
        try:
            exec(code, {"__name__": "__main__"})
        finally:
            sys.settrace(None)
    if not any(s["output"] for s in steps):
        raise ValueError(f"Missing print output in {filename}")
    return {"sha256": hashlib.sha256(example["code"].encode()).hexdigest(), "steps": steps}


if __name__ == "__main__":
    examples = json.loads(subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {course} from './web/course.js';"
        "console.log(JSON.stringify(course.map(({id,code}) => ({id,code}))))",
    ], cwd=ROOT))
    replays = {e["id"]: record(e) for e in examples}
    data = json.dumps(replays, ensure_ascii=False, indent=2) + "\n"
    target = ROOT / "web" / "replays.json"
    # Stage on the same filesystem so replacement is atomic.
    with TemporaryDirectory(dir=target.parent) as folder:
        temp = Path(folder) / target.name
        temp.write_text(data, encoding="utf-8")
        temp.replace(target)
    print(f"Recorded {len(examples)} examples with Python {sys.version.split()[0]}, NumPy {np.__version__}")

# Reproduce and record

Identify the process owning the symptom, the actual runtime binary, arguments, working directory and dependency versions. Check whether a wrapper changes interpreter, environment or working directory. Reproduce the user's input on the ordinary entry point and record the observed output or exception.

Keep a short journal for a long investigation. Record the failing command, expected result, hypotheses and predicted observations, what you actually observed, and each temporary change you own. Use a temporary directory for debug files. Keep secrets out of saved traces and capture only the fields needed.

Adapted for Antigravity from the OmO debugging guide.

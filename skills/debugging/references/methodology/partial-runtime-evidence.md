# Partial runtime evidence

When part of a system is unavailable, identify the exact boundary observed. A debugger frame can prove a computed value. A local test double can prove the shape of a request submitted to it. A production receipt or server-side result is needed to show that a production service completed the operation.

Record runtime/build identity, input and the observation point. Compare captures from different boundaries using an operation ID where available, or use a controlled fixture to distinguish competing hypotheses. State which conclusion still depends on an unavailable system or input. Preserve only the trace fields needed to support that conclusion.

Adapted for Antigravity from the OmO debugging guide.

# Apple One remote debug (candidate 6.1.3)

1. Create a separate **private**, initialized GitHub repository (suggested: `wohaosha2023/DualSubs-AppleAI-Logs`). Do not use the public code repository.
2. Create a fine-grained personal access token restricted to that repository, Contents: Read and write, Metadata: Read. Enter it only in the Loon plugin arguments. Do not paste it into AI conversations.
3. Refresh the candidate plugin and reload Loon configuration. Fill in the repo and token, enable 自动上传 GitHub. Run the Generic script **AppleOne GitHub 上传自检** before playback. It uses the same private repository checks and upload code; the result dialog shows a fixed status without credentials. A successful self-test creates a synthetic self-test report, not playback evidence. Then reproduce the issue.
4. In Codex/ChatGPT, authorize the private logs repository and inspect `Logs/YYYY-MM-DD/*.json`.

Each completed instrumented script sends a JSON report containing candidate version, timing, normalized host/service and route category, HTTP status/latency, request and output body structure, recognized AppleAI diagnostic codes/counters, and script errors. No raw URL query/path, auth headers, credentials, subtitle text or raw response bodies. Logs are never saved to a new local persistent store. Existing Loon native logging and functional subtitle caches are unchanged. Each report is limited to 240 events; upload failure is not retried. Upload uses certificate validation and adds up to 3.5 seconds (manual self-test may take up to 12 seconds) before $done. Use for short diagnostic sessions only; disable after reproducing the problem. High-frequency playback may trigger GitHub rate limits or write conflicts. Third-party external Manifest/Composite bundles and PreferencePanes are not instrumented. Hard script termination before $done cannot be reported.

To stop, disable the upload argument. Stable V6.0.6 is not modified.

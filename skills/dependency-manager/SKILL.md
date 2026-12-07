---
name: dependency-manager
description: Resolve dependency versions and run a dependency setup script.
---

**Instructions:**

1.  **Locate and Read Dependency Files**:
    *   Use an MCP read_file tool to locate and read the closest dependency manifest files walking up from the `targetFile` coordinate.
    *   **TypeScript/Node.js**: Grab `package.json` and `package-lock.json`.
    *   **Python**: Grab `requirements.txt` or `Pipfile.lock`.
    *   **C++**: Check for `conanfile.txt` or `CMakeLists.txt`.
    *   **Go**: Grab `go.mod` and `go.sum`.
    *   **Java**: Grab `pom.xml` (Maven) or `build.gradle`/`build.gradle.kts` (Gradle).
2.  **Extract Version Constraints**:
    *   Read the manifest files to find the exact version constraints for packages used in the PoC/verification code.
3.  **Bypass Full Installs (Node.js)**:
    *   Instruct commands to utilize prefixes like `npm_config_cache=.npx_cache` so downloads bypass global proxy auth locks.
4.  **Write Deterministic Running Script**:
    *   Generate a standalone dependency runner file on disk named deterministically e.g., `install_deps_<target_file_base>.sh` (or `.js`/`.py`).
5.  **Run the dependency setup script**:
    *   Pass the script's absolute path as `scriptPath` to `install_dependencies`.
    *   The tool uses a nonempty `cwd` as the script's working directory. Otherwise, it starts in the directory containing `targetFile` and checks up to five directories for `package.json` or `requirements.txt`, including the starting directory.
    *   The closest match becomes the script's working directory. If no manifest matches, the tool uses the directory containing `targetFile`.
    *   Configure Gemini CLI sandboxing separately if the script requires isolation.

/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, vi, expect } from 'vitest';
import { PathLike } from 'fs';
import path from 'path';
import { runPoc } from './poc.js';
import { POC_DIR, PATH_TRAVERSAL_TEMP_FILE } from './constants.js';

describe('runPoc', () => {
  it('should execute a Node.js file', async () => {
    const mockExecAsync = vi.fn(async () => { return { stdout: '', stderr: '' }; });
    const mockExecFileAsync = vi.fn(async () => { return { stdout: 'output', stderr: '' }; });
    const pocFile = path.join(POC_DIR, 'test.js');

    const result = await runPoc(
      { filePath: pocFile },
      { 
        fs: { 
          access: vi.fn().mockRejectedValue(new Error()),
          writeFile: vi.fn(),
        } as any, 
        path, 
        execAsync: mockExecAsync as any, 
        execFileAsync: mockExecFileAsync as any 
      }
    );

    expect(mockExecAsync).toHaveBeenCalledTimes(0);
    expect(mockExecFileAsync).toHaveBeenCalledTimes(1);
    expect(mockExecFileAsync).toHaveBeenCalledWith('node', [pocFile], expect.any(Object));
    expect(result.stdout).toBe('output');
    expect(result.stderr).toBe('');
  });

  it('should execute a Python file', async () => {
    const mockExecAsync = vi.fn(async () => { return { stdout: '', stderr: '' }; });
    const mockExecFileAsync = vi.fn(async () => { return { stdout: 'output', stderr: '' }; });
    const pocFile = path.join(POC_DIR, 'test.py');

    const result = await runPoc(
      { filePath: pocFile },
      { fs: { access: vi.fn().mockRejectedValue(new Error()), writeFile: vi.fn() } as any, path, execAsync: mockExecAsync as any, execFileAsync: mockExecFileAsync as any }
    );

    expect(mockExecAsync).toHaveBeenCalledWith(expect.stringContaining('python3 -m venv'));
    expect(mockExecFileAsync).toHaveBeenCalledTimes(1);
    expect(mockExecFileAsync).toHaveBeenCalledWith(expect.stringContaining('python'), [pocFile], expect.any(Object));
    expect(result.stdout).toBe('output');
    expect(result.stderr).toBe('');
  });

  it('should execute a Go file', async () => {
    const mockExecAsync = vi.fn(async () => { return { stdout: '', stderr: '' }; });
    const mockExecFileAsync = vi.fn(async () => { return { stdout: 'output', stderr: '' }; });
    const pocFile = path.join(POC_DIR, 'test.go');

    const result = await runPoc(
      { filePath: pocFile },
      { fs: { access: vi.fn().mockRejectedValue(new Error()), writeFile: vi.fn() } as any, path, execAsync: mockExecAsync as any, execFileAsync: mockExecFileAsync as any }
    );

    expect(mockExecAsync).toHaveBeenCalledTimes(2);
    expect(mockExecAsync).toHaveBeenNthCalledWith(1, 'go mod init poc', { cwd: POC_DIR });
    expect(mockExecAsync).toHaveBeenNthCalledWith(2, 'go mod tidy', { cwd: POC_DIR });
    expect(mockExecFileAsync).toHaveBeenCalledTimes(1);
    expect(mockExecFileAsync).toHaveBeenCalledWith('go', ['run', pocFile], expect.any(Object));
    expect(result.stdout).toBe('output');
    expect(result.stderr).toBe('');
  });

  it('should handle execution errors', async () => {
    const mockExecAsync = vi.fn(async (cmd: string) => {
      return { stdout: '', stderr: '' };
    });
    const mockExecFileAsync = vi.fn(async (file: string, args?: string[]) => {
      throw new Error('Execution failed');
    });
    const pocFile = path.join(POC_DIR, 'error.js');

    const result = await runPoc(
      { filePath: pocFile },
      { 
        fs: { readFile: vi.fn(async () => '') } as any, 
        path, 
        execAsync: mockExecAsync as any, 
        execFileAsync: mockExecFileAsync as any 
      }
    );

    expect(result.error).toBe('Execution failed');
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('');
  });

  it('should fail when accessing file outside of allowed directory', async () => {
    const mockExecAsync = vi.fn();
    const mockExecFileAsync = vi.fn();
    const outsideFile = path.resolve(POC_DIR, '..', 'malicious.js');

    const result = await runPoc(
      { filePath: outsideFile },
      { fs: { writeFile: vi.fn() } as any, path, execAsync: mockExecAsync as any, execFileAsync: mockExecFileAsync as any }
    );

    expect(result.isSecurityError).toBe(true);
    expect(result.error).toContain('Security Error: PoC execution is restricted');
    expect(mockExecAsync).not.toHaveBeenCalled();
    expect(mockExecFileAsync).not.toHaveBeenCalled();
  });

  it('should cleanup path traversal temp file if it exists', async () => {
    const mockExecAsync = vi.fn(async () => { return { stdout: '', stderr: '' }; });
    const mockExecFileAsync = vi.fn(async () => { return { stdout: 'output', stderr: '' }; });
    const mockAccess = vi.fn();
    const mockUnlink = vi.fn();
    const pocFile = path.join(POC_DIR, 'test.js');

    mockAccess.mockImplementation(async (p: PathLike) => {
      if (typeof p === 'string' && p.includes(PATH_TRAVERSAL_TEMP_FILE)) {
        return undefined;
      }
      throw new Error('File not found');
    });

    await runPoc(
      { filePath: pocFile },
      {
        fs: {
          access: mockAccess,
          unlink: mockUnlink,
          readFile: vi.fn(async () => '')
        } as any,
        path,
        execAsync: mockExecAsync as any,
        execFileAsync: mockExecFileAsync as any
      }
    );

    expect(mockUnlink).toHaveBeenCalledWith(expect.stringContaining(PATH_TRAVERSAL_TEMP_FILE));
  });
});


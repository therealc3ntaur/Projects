/* Safeguards (built-in mitigations), unlocked by player level.
 * effect[vulnKey] = [verdict, explanation]
 *   catch: usually detects the bug and stops the program
 *   limit: the bug still happens, but it is harder to abuse
 *   none : does nothing for this kind of bug
 * Only clear-cut pairs are listed; the in-round question is asked only for these. */
window.SAFEGUARDS = [
  {
    key: 'canary', name: 'Stack canary', short: 'stack canary', level: 3, mark: 'SC', hue: 45,
    what: 'The compiler places a random value (the "canary") between a function\'s local buffers and the saved data it needs to return safely. Just before returning, it checks the value. If it changed, the program aborts with "stack smashing detected".',
    gaps: 'The check only happens when the function returns, after the overflow. It does not notice changes to variables sitting next to the buffer, does not cover heap memory, and does nothing for logic bugs.',
    lesson: 'A canary is a tripwire, not a wall: it turns many stack overflows into a crash, but the bug is still there.',
    effect: {
      overflow: ['catch', 'An overflow that runs past the buffer tramples the canary and is detected when the function returns. Variables right next to the buffer can still be changed before that check.'],
      fmt: ['none', 'printf reads memory directly instead of overflowing a buffer, so the canary never changes.'],
      index: ['none', 'An out-of-range index jumps straight to one address, skipping over the canary entirely.'],
      cmdi: ['none', 'Command injection corrupts no memory at all; the program does exactly what its code says.'],
      creds: ['none', 'A hardcoded secret is a design flaw; there is nothing for a memory check to detect.'],
      path: ['none', 'Path traversal is a logic bug; memory is never corrupted.'],
      null: ['none', 'The NULL dereference crashes immediately; it never touches the canary.'],
      uaf: ['none', 'Use-after-free happens on the heap, which stack canaries do not watch.'],
      dfree: ['none', 'Double free corrupts heap bookkeeping, which stack canaries do not watch.'],
      toctou: ['none', 'A race on a file name involves no memory corruption.'],
      uninit: ['none', 'Reading leftover memory changes nothing, so there is nothing to detect.']
    }
  },
  {
    key: 'nx', name: 'NX / DEP', short: 'NX', level: 5, mark: 'NX', hue: 200,
    what: 'Memory that holds data (the stack and the heap) is marked non-executable, so the CPU refuses to run instructions from it. Code lives in read-only, executable pages; data lives in writable, non-executable ones.',
    gaps: 'It does not prevent memory corruption itself, and attackers have found ways to misuse code that is already in the program. It has no effect on logic bugs.',
    lesson: 'NX removes the simplest way to abuse memory corruption. It does not remove the corruption.',
    effect: {
      overflow: ['limit', 'The overflow still corrupts memory, but data it writes cannot be run as code, which removes the simplest way to abuse it.'],
      index: ['limit', 'The stray write still happens; NX just means injected data cannot be executed.'],
      uaf: ['limit', 'The stale pointer is still used, but planting runnable code in the freed memory no longer works.'],
      cmdi: ['none', 'The injected commands are run by the real shell, which is legitimate, executable code.'],
      creds: ['none', 'Logging in with a leaked password needs no memory tricks at all.'],
      path: ['none', 'Reading the wrong file is a logic bug; nothing is executed from data memory.'],
      toctou: ['none', 'Swapping a file in the race window involves no code execution from data.'],
      null: ['none', 'A NULL dereference crashes either way.'],
      uninit: ['none', 'Leaking leftover memory involves no code execution.']
    }
  },
  {
    key: 'aslr', name: 'ASLR', short: 'ASLR', level: 7, mark: 'AS', hue: 280,
    what: 'Address Space Layout Randomisation: each time the program runs, the OS loads it, its libraries, the stack and the heap at different random addresses.',
    gaps: 'A single leaked address can reveal the layout, which is why "harmless" information leaks get taken seriously. The main program is only randomised if it is built as a position-independent executable (PIE).',
    lesson: 'ASLR hides the map. Leak bugs hand it back, so leaks matter even when they look minor.',
    effect: {
      overflow: ['limit', 'The overflow still happens, but the attacker does not know where anything is in memory, so it is much harder to aim.'],
      uaf: ['limit', 'The stale pointer is still used, but not knowing addresses makes it harder to control what happens next.'],
      dfree: ['limit', 'Heap corruption still happens; randomised addresses make it harder to turn into anything predictable.'],
      cmdi: ['none', 'Injected shell commands do not care where anything is in memory.'],
      creds: ['none', 'A leaked password works no matter where the program is loaded.'],
      path: ['none', 'File paths are not memory addresses; randomisation does not help.'],
      toctou: ['none', 'The file race works the same at any memory layout.'],
      null: ['none', 'Address zero is address zero: the crash happens regardless.']
    }
  },
  {
    key: 'fortify', name: 'FORTIFY_SOURCE', short: 'FORTIFY_SOURCE', level: 9, mark: 'FS', hue: 140,
    what: 'With -D_FORTIFY_SOURCE, the compiler swaps calls like strcpy, strcat, memcpy and sprintf for checked versions whenever it knows the destination\'s size, and aborts on overflow. It also rejects %n in format strings that live in writable memory.',
    gaps: 'It only works where the size is known at compile time (local arrays, not most heap pointers). It does not cover plain array indexing or hand-written copy loops, and not every library function has a checked version.',
    lesson: 'FORTIFY catches the classic library-call overflows for free. Your own loops and pointer arithmetic are still on you.',
    effect: {
      overflow: ['catch', 'The destination is a local array of known size, so the copy call is replaced by a checked version that aborts on overflow.'],
      fmt: ['limit', 'Writing through %n is blocked, but reading memory with %x or %s still works, so leaks remain.'],
      index: ['none', 'Plain array indexing is not a library call, so there is nothing to swap in.'],
      cmdi: ['none', 'system() with a bounded string is "correct" as far as FORTIFY can tell.'],
      creds: ['none', 'Nothing about a hardcoded secret looks wrong to a size check.'],
      path: ['none', 'The path fits its buffer; it just points somewhere it should not.'],
      uaf: ['none', 'FORTIFY checks sizes, not whether memory is still allocated.'],
      dfree: ['none', 'free() is not size-checked by FORTIFY.'],
      toctou: ['none', 'Every call is individually fine; the race is between them.'],
      null: ['none', 'There is no size to check on a NULL pointer.']
    },
    skip: ['read_ssid']   // scanf("%s") is not reliably fortified: no clear answer, do not ask
  },
  {
    key: 'heap', name: 'Hardened allocator', short: 'hardened allocator', level: 11, mark: 'HA', hue: 15,
    what: 'Modern memory allocators check their own bookkeeping: they detect many double frees and corrupted free lists and abort. Some also delay reusing freed memory (quarantine) or fill it with junk.',
    gaps: 'It cannot catch every use-after-free, and only watches the heap, not stack memory or logic bugs.',
    lesson: 'The allocator can catch a messy free() pattern, but it cannot make a dangling pointer safe.',
    effect: {
      dfree: ['catch', 'The allocator notices the block is already on its free list and aborts ("double free detected").'],
      uaf: ['limit', 'Freed memory may be held back or filled with junk before reuse, making the stale pointer harder to abuse, but it is still read.'],
      overflow: ['none', 'These buffers live on the stack, which the heap allocator never sees.'],
      fmt: ['none', 'Format string bugs do not go through the allocator.'],
      cmdi: ['none', 'Command injection involves no memory corruption.'],
      creds: ['none', 'A hardcoded secret has nothing to do with heap memory.'],
      path: ['none', 'Path traversal is a logic bug.'],
      toctou: ['none', 'A file race does not involve the heap.']
    }
  }
];
window.SG_VERDICTS = {
  catch: ['Usually catches it', 'Detects the bug and stops the program'],
  limit: ['Limits the damage', 'The bug still happens, but it is harder to abuse'],
  none: ['No effect', 'Does not apply to this kind of bug']
};

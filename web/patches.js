/* Patch bonus: for each vulnerable snippet (keyed by its first function name),
 * why the real fix works, plus two tempting-but-wrong fixes and why they fail.
 * The correct option's text is the snippet's own `fix` in data.js. */
window.PATCHES = {
  // ---------- overflow ----------
  set_name: { ok: 'snprintf never writes more than sizeof(name) bytes and always NUL-terminates.', wrong: [
    ['char name[256];', 'A bigger buffer only raises the bar: strcpy still copies however much input there is.'],
    ['strncpy(name, input, strlen(input));', 'The limit is the SOURCE length, not the destination size, so it is no limit at all.']] },
  read_command: { ok: 'fgets stops after sizeof(cmd) - 1 bytes and terminates the string.', wrong: [
    ['gets(cmd);\nif (strlen(cmd) >= 32) return;', 'Checking after gets() is too late: the overflow already happened during the read.'],
    ['gets(cmd);\ncmd[31] = \'\\0\';', 'Terminating afterwards does not undo the bytes already written past the end.']] },
  log_event: { ok: 'snprintf truncates the line at sizeof(line) instead of overflowing.', wrong: [
    ['char line[128];', 'Still unbounded: user can be any length.'],
    ['sprintf(line, "[%.64s] event %d", user, code);', 'Capping user at 64 characters still overflows: the brackets and " event NNN" push the total past 64 bytes.']] },
  show_welcome: { ok: 'One bounded call builds the whole message, truncating if needed.', wrong: [
    ['strncat(msg, nick, sizeof(msg));', 'strncat\'s limit is how many bytes to APPEND, not the buffer size. With 14 bytes already used, this can still overflow.'],
    ['char msg[80] = "Welcome back, ";', 'Bigger buffer, same unbounded strcat.']] },
  read_ssid: { ok: 'The field width caps the read at 32 characters, leaving room for the NUL in ssid[33].', wrong: [
    ['scanf("%33s", ssid)', 'Off by one: 33 characters plus the NUL terminator needs 34 bytes.'],
    ['scanf("%s", ssid);\nssid[32] = \'\\0\';', 'Truncating after the read is too late; the overflow already happened.']] },

  // ---------- fmt ----------
  show_status: { ok: 'With a constant "%s" format, out is only data and its % signs are printed literally.', wrong: [
    ['char out[512];', 'Size is not the problem: out is still used as the format string.'],
    ['printf(out, NULL);', 'Adding an argument does not stop printf interpreting the % directives inside out.']] },
  log_login: { ok: 'username becomes an argument, never a format.', wrong: [
    ['fprintf(logfile, username, 0);', 'Extra arguments do not help: username is still the format.'],
    ['if (strlen(username) < 32)\n    fprintf(logfile, username);', 'Short strings can still contain %x or %n.']] },
  report_error: { ok: 'A constant format string means detail is just printed.', wrong: [
    ['syslog(LOG_NOTICE, detail);', 'Changing the log level changes nothing: detail is still the format string.'],
    ['char b[64];\nsnprintf(b, sizeof(b), "%s", detail);\nsyslog(LOG_ERR, b);', 'Copying it first just moves the problem: b is still attacker text used as a format.']] },
  set_title: { ok: 'Keeps the length limit AND makes t plain data.', wrong: [
    ['snprintf(title, sizeof(title) - 1, t);', 'The size was never the issue: t is still the format string.'],
    ['char title[256];', 'A bigger buffer does nothing about % directives in t.']] },

  // ---------- cmdi ----------
  ping_host: { ok: 'With no shell parsing the command there is nothing to inject into, and the allowlist rejects odd hosts early.', wrong: [
    ['Wrap host in quotes: "ping -c 1 \'%s\'"', 'host can contain a \' of its own to close the quotes.'],
    ['Strip semicolons from host before building the command.', 'Blocklists miss other shell syntax: |, &, $( ), backticks, newlines.']] },
  lookup_user: { ok: 'Reading the file directly in C means no shell ever sees name.', wrong: [
    ['Use double quotes instead of single quotes.', 'Inside double quotes the shell still expands $( ) and backticks.'],
    ['Limit name to 16 characters.', 'A short payload like ";reboot" fits easily.']] },
  set_timezone: { ok: 'Allowlisting known zones and skipping the shell removes the injection point entirely.', wrong: [
    ['Use strlcat instead of strncat.', 'Length was already handled. The problem is the shell, not the size.'],
    ['Run the command as a less privileged user.', 'Good defence in depth, but the injection is still there; it just does less damage.']] },

  // ---------- creds ----------
  check_login: { ok: 'No shared secret ships in the firmware; each device verifies against its own stored hash.', wrong: [
    ['Change the backdoor password to something long and random.', 'A stronger built-in password is still identical on every device and sits in every firmware image.'],
    ['Store the password XOR-ed with a key so `strings` cannot see it.', 'Obfuscation costs an attacker minutes. The secret is still in the binary.']] },
  upload_stats: { ok: 'Per-device credentials mean one extracted key only exposes one device, and it can be revoked.', wrong: [
    ['Base64-encode the key in the source.', 'Encoding is not encryption: anyone can decode it.'],
    ['Move the key into a config file shipped with the firmware.', 'Same key on every device, just in a different file of the same image.']] },
  decrypt_config: { ok: 'A key derived from per-device hardware is not in the firmware at all.', wrong: [
    ['Use a 256-bit key instead of a 128-bit one.', 'Key length does not matter if the key ships inside the binary.'],
    ['Split the key into two arrays and join them at runtime.', 'Obfuscation: both halves are still in the binary.']] },

  // ---------- obo ----------
  store_serial: { ok: 'i < 16 visits exactly indices 0..15.', wrong: [
    ['for (int i = 1; i <= 16; i++)', 'Still writes serial[16], and now skips serial[0] too.'],
    ['for (int i = 0; i <= 16 && src[i]; i++)', 'Stops early on short input, but a 17-character src still writes serial[16].']] },
  set_label: { ok: 'Copy at most 31 bytes and terminate at index 31, the last valid one.', wrong: [
    ['label[sizeof(label) + 1] = \'\\0\';', 'Even further out of bounds.'],
    ['strncpy(label, in, sizeof(label));\n/* drop the terminator line */', 'A 32-character input then leaves label with no NUL at all, so later reads run past its end.']] },
  dup_name: { ok: 'n + 1 bytes fits the string and its NUL terminator.', wrong: [
    ['memcpy(copy, name, n);', 'Fits the buffer but drops the terminator, so copy is not a valid C string.'],
    ['char *copy = malloc(n * 2);', 'Works by accident for most names, but for an empty name it is malloc(0), and the 1-byte copy still overflows.']] },

  // ---------- index ----------
  set_preset: { ok: 'Both ends of the range are checked before indexing.', wrong: [
    ['if (slot > 7) return;', 'Misses negative slots: presets[-5] is still reachable.'],
    ['if (slot >= 0 && slot <= 8)\n    presets[slot] = temp;', 'Off by one: presets[8] is past the end.']] },
  mode_name: { ok: 'Negative modes are now rejected too.', wrong: [
    ['if (mode >= 3) return "unknown";', 'Same check written differently: still no lower bound.'],
    ['return names[mode % 3];', 'In C, -1 % 3 is -1, so negative modes still index before the array.']] },
  on_packet: { ok: 'Indices 0..3 are the only ones that reach volume[].', wrong: [
    ['if (ch > 4) return;', 'Off by one: ch == 4 still writes past the end.'],
    ['if (level > 100) return;', 'That validates the value being stored, not the index.']] },

  // ---------- path ----------
  serve_file: { ok: 'Either the name cannot express a directory change, or the final resolved path is verified.', wrong: [
    ['Reject names that start with "/".', '"../../etc/shadow" does not start with / and still escapes.'],
    ['Remove every "../" from name once before using it.', '"....//" becomes "../" after one pass of removal.']] },
  read_doc: { ok: 'Checking the resolved path means "../" tricks are already gone when the prefix is compared.', wrong: [
    ['Also check that path ends with ".txt".', '"/srv/docs/../../home/me/secret.txt" passes both checks.'],
    ['Compare the prefix with strncasecmp instead.', 'Letter case is not the problem; "../" is.']] },
  save_avatar: { ok: 'The file name no longer contains user-controlled path characters.', wrong: [
    ['Open the file with mode "wbx" so it never overwrites.', 'Stops overwriting, but users can still create files anywhere.'],
    ['Limit user to 32 characters.', '"../../etc/cron.d/x" is only 18.']] },

  // ---------- null ----------
  load_config: { ok: 'The NULL case is handled before the first ->.', wrong: [
    ['if (c->volume == 0) return NULL;', 'Reading c->volume IS the NULL dereference.'],
    ['Allocate a larger size.', 'Any allocation can fail; the result still has to be checked.']] },
  apply_theme: { ok: 'An unknown name falls back to a real theme instead of NULL.', wrong: [
    ['if (t->fg == NULL) return;', 'Reading t->fg is already the NULL dereference.'],
    ['assert(t != NULL);', 'assert aborts on purpose (and vanishes in release builds), so unknown names still crash the device.']] },
  init_paths: { ok: 'A missing HOME is handled before strlen touches it.', wrong: [
    ['if (strlen(home) == 0) return;', 'strlen(NULL) is the crash.'],
    ['Wrap the code in a try/catch.', 'C has no exceptions; a NULL dereference is a crash, not a catchable error.']] },

  // ---------- intof ----------
  alloc_records: { ok: 'Rejecting counts that would overflow means the size is always exact (calloc does this check for you).', wrong: [
    ['if (size == 0) return NULL;', 'A wrapped size is usually small, not zero, so this rarely triggers.'],
    ['int size = count * sizeof(struct rec);', 'A signed int overflows too (and that is undefined behaviour).']] },
  append: { ok: 'Comparing against the space left avoids computing the sum that wraps.', wrong: [
    ['if (len == 0) return -1;', 'Rejecting empty chunks does not stop the sum from wrapping.'],
    ['if (total >= m->cap) return -1;', 'Same wrapped total, just a slightly stricter comparison.']] },
  join: { ok: 'Checks the addition cannot wrap before doing it.', wrong: [
    ['char *out = malloc(la + lb + 2);', 'One extra byte does not stop the sum wrapping.'],
    ['if (la + lb + 1 > MAX_MSG) return NULL;', 'That checks the already-wrapped sum, so huge lengths still pass.']] },

  // ---------- sign ----------
  read_name: { ok: 'Negative lengths are rejected before they can become huge sizes.', wrong: [
    ['if (len >= 64) return -1;', 'Tweaks the upper bound, still no check for negative len.'],
    ['memcpy(out, rx_buf, abs(len));', 'abs(-1000) = 1000 still overflows the 64-byte buffer, and abs(INT_MIN) stays negative.']] },
  parse_tlv: { ok: 'Reading the length as unsigned means it can only be 0..255.', wrong: [
    ['if (len > 127) return -1;', 'Negative values are still less than 127.'],
    ['memcpy(value, p + 2, (size_t)len);', 'Writing the cast explicitly does not change the result: -1 still becomes huge.']] },

  // ---------- uninit ----------
  get_mode: { ok: 'Every path now returns a defined value.', wrong: [
    ['else mode = mode;', 'Assigning mode to itself still reads the uninitialized value.'],
    ['if (mode < 0) mode = 0;', 'Comparing mode already reads the uninitialized value.']] },
  send_status: { ok: 'Zeroing first means fields you do not set are sent as zeros, not leftovers.', wrong: [
    ['st.note[0] = \'\\0\';', 'Only the first byte is set; the other 23 still leak.'],
    ['send(sock, &st, sizeof(st) - 1, 0);', 'Still sends 23 uninitialized bytes of note.']] },

  // ---------- uaf ----------
  close_session: { ok: 'Everything needed from s is read while it is still valid.', wrong: [
    ['Swap the two free() calls.', 's is still freed before s->id is read.'],
    ['Set s = NULL right after free(s).', 'Then log_msg dereferences NULL instead: a crash instead of a use-after-free.']] },
  remove_device: { ok: 'The callback runs while d is still alive.', wrong: [
    ['Add if (d) before calling on_remove.', 'd is not NULL, it is freed; the check passes.'],
    ['Call list_unlink(d) after free(d).', 'That adds another use after the free.']] },
  logout: { ok: 'Clearing the pointer makes the existing if (current) check meaningful.', wrong: [
    ['In logout: if (current) free(current);', 'Prevents nothing: the pointer is still left dangling afterwards.'],
    ['In show_profile: check current->name != NULL.', 'Reading current->name is itself a use-after-free.']] },

  // ---------- dfree ----------
  process: { ok: 'Exactly one free per path, all in the shared cleanup.', wrong: [
    ['Set buf = NULL before the first free(buf).', 'Then free(NULL) frees nothing and the memory leaks, and the later free(buf) frees nothing either. NULL must come AFTER free.'],
    ['Remove the free() under out:.', 'Fixes the error path, but now buf leaks on the success path.']] },
  shutdown_dev: { ok: 'd->fw is released exactly once.', wrong: [
    ['Free d before d->fw.', 'Then d->fw is read from freed memory: a use-after-free.'],
    ['Check if (d->fw) before the second free.', 'd->fw still holds the old, already-freed address, so the check passes.']] },

  // ---------- toctou ----------
  write_report: { ok: 'Checking the already-open file means the thing checked is the thing used.', wrong: [
    ['Call access() twice to be sure.', 'Two checks still leave a gap before fopen().'],
    ['Make the code between access() and fopen() faster.', 'A narrower window is still a window; an attacker can retry thousands of times.']] },
  save_cache: { ok: 'O_EXCL fails if the file exists, so check-and-create is one atomic step.', wrong: [
    ['Use lstat() instead of stat().', 'Still two separate steps with a gap between them.'],
    ['unlink() the file first, then open() it.', 'Another gap: it can be re-created between unlink and open.']] }
};

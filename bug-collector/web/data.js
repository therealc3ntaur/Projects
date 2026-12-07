/* Bug Collector — game content.
 *
 * VULNS: the vulnerability types (compendium + economy).
 * SNIPPETS: vulnerable functions. A line ending in  //@BUG  is a correct answer.
 * DECOYS: safe functions mixed into longer codebases. A line ending in
 *         //@SAFE: reason  explains why that lookalike line is fine.
 * Keep code lines short (~46 chars) so they read well on a phone.
 */
window.VULNS = [
  {
    key: 'overflow', name: 'Unbounded Copy', critter: 'Overflow Beetle', cwe: 'CWE-120',
    tier: 1, price: 0, reward: 100, xp: 20,
    look: { hue: 8, body: 'round', pattern: 'dots', legs: 6, antenna: 'club' },
    tip: 'Copies into a fixed-size buffer with no length limit: strcpy, strcat, sprintf, gets.',
    summary: 'Data is copied into a fixed-size buffer without checking that it fits. Anything longer than the buffer spills into whatever memory sits next to it.',
    impact: 'Overwriting neighbouring memory can crash the program, silently change other variables, or corrupt the bookkeeping the program uses to decide what to run next. That makes this one of the most serious classic bugs in C.',
    spot: [
      'Look for copy functions that take no size: gets, strcpy, strcat, sprintf, scanf("%s").',
      'Ask: where does the source come from, and can it be longer than the destination?',
      'A copy is only safe if something bounds it by the destination size (sizeof(dst)).'
    ],
    bad: 'void greet(const char *input) {\n    char name[16];\n    strcpy(name, input);\n    printf("Hi %s\\n", name);\n}',
    good: 'void greet(const char *input) {\n    char name[16];\n    snprintf(name, sizeof(name),\n             "%s", input);\n    printf("Hi %s\\n", name);\n}',
    famous: 'The 1988 Morris worm spread partly by overflowing a gets() buffer in the fingerd service, one of the first widely known internet incidents.'
  },
  {
    key: 'fmt', name: 'Format String', critter: 'Percent Moth', cwe: 'CWE-134',
    tier: 1, price: 0, reward: 100, xp: 20,
    look: { hue: 280, body: 'wide', pattern: 'chevron', legs: 6, antenna: 'feather', wings: true },
    tip: 'User text passed as the FIRST argument of printf / fprintf / syslog.',
    summary: 'Text from outside the program is used as the format string of printf-style functions, so any % directives inside it are obeyed instead of printed.',
    impact: 'printf trusts the format string to say how many arguments exist. Directives in attacker text make it read values that were never passed, leaking memory contents, and some directives can even write to memory.',
    spot: [
      'Check the first argument of printf, fprintf, sprintf, snprintf, syslog.',
      'If it is a variable rather than a "string literal", ask where that variable came from.',
      'The fix is almost always printf("%s", text).'
    ],
    bad: 'void log_user(const char *name) {\n    printf(name);\n}',
    good: 'void log_user(const char *name) {\n    printf("%s", name);\n}',
    famous: 'Format string bugs were publicised around 2000, when one in the wu-ftpd FTP server affected a large share of internet hosts.'
  },
  {
    key: 'cmdi', name: 'Command Injection', critter: 'Semicolon Weevil', cwe: 'CWE-78',
    tier: 1, price: 0, reward: 120, xp: 22,
    look: { hue: 40, body: 'long', pattern: 'stripes', legs: 6, antenna: 'straight' },
    tip: 'User input pasted into a string that is run by a shell: system(), popen().',
    summary: 'Untrusted input is glued into a command line that is then run by a shell. Shell punctuation such as ; | ` $( ) in the input changes what gets executed.',
    impact: 'The device runs commands of the attacker\'s choosing, usually with the program\'s full privileges. On embedded devices that is often root.',
    spot: [
      'Find system(), popen(), and exec of "/bin/sh -c".',
      'Trace the command string back: does any part of it come from a user, file, or network?',
      'Quotes around the input do not help: the input can contain a quote too.',
      'Safer: avoid the shell entirely (execv with an argument array) and allowlist inputs.'
    ],
    bad: 'void ping(const char *host) {\n    char cmd[128];\n    snprintf(cmd, sizeof(cmd),\n             "ping -c1 %s", host);\n    system(cmd);\n}',
    good: 'void ping(const char *host) {\n    if (!is_hostname(host))\n        return;\n    char *argv[] = {"ping", "-c1",\n                    (char *)host, NULL};\n    run_argv(argv); /* no shell */\n}',
    famous: 'Shellshock (CVE-2014-6271, 2014) let specially crafted environment variables make bash run extra commands, reachable through many web servers.'
  },
  {
    key: 'creds', name: 'Hardcoded Secret', critter: 'Plaintext Tick', cwe: 'CWE-798',
    tier: 2, price: 300, reward: 150, xp: 28,
    look: { hue: 120, body: 'round', pattern: 'plain', legs: 8, antenna: 'none' },
    tip: 'Passwords, API keys, or crypto keys written directly in the source.',
    summary: 'A password, API key, or encryption key is written directly into the code, so it ships inside every copy of the firmware.',
    impact: 'Anyone with the binary can pull the secret out (often just with the "strings" tool). It is identical on every device and owners cannot change it, so one leak opens them all.',
    spot: [
      'Look for string literals compared against passwords or PINs.',
      'Look for #define KEY, static byte arrays named key / secret / token.',
      'Comparing against a per-device hash from storage is fine; comparing against a literal is not.'
    ],
    bad: 'int login(const char *pw) {\n    return strcmp(pw, "hunter2") == 0;\n}',
    good: 'int login(const char *pw) {\n    uint8_t h[32];\n    hash_pw(pw, device_salt, h);\n    return ct_equal(h, stored_hash, 32);\n}',
    famous: 'The Mirai botnet (2016) took over hundreds of thousands of cameras and routers simply by trying a short list of factory default logins.'
  },
  {
    key: 'obo', name: 'Off-by-One', critter: 'Fencepost Mite', cwe: 'CWE-193',
    tier: 2, price: 600, reward: 200, xp: 35,
    look: { hue: 190, body: 'round', pattern: 'stripes', legs: 6, antenna: 'curly' },
    tip: 'A loop or index that goes exactly one element too far: <= N, buf[sizeof(buf)], malloc(strlen(s)).',
    summary: 'A boundary is miscounted by exactly one: a loop runs one time too many, a terminator lands one byte past the end, or an allocation forgets the NUL byte.',
    impact: 'Even a single stray byte can overwrite part of a neighbouring variable or allocator metadata. One-byte overwrites have repeatedly turned out to be enough to break programs badly.',
    spot: [
      'An array of N elements has valid indices 0 .. N-1. Watch for <= N in loops.',
      'buf[sizeof(buf)] is always one past the end.',
      'strlen() does not count the NUL terminator: copies need strlen(s) + 1 bytes.'
    ],
    bad: 'char id[8];\nfor (int i = 0; i <= 8; i++)\n    id[i] = src[i];',
    good: 'char id[8];\nfor (int i = 0; i < 8; i++)\n    id[i] = src[i];',
    famous: 'Fencepost errors are named after the puzzle: a 10 m fence with a post every metre needs 11 posts, not 10.'
  },
  {
    key: 'index', name: 'Unchecked Index', critter: 'Index Earwig', cwe: 'CWE-129',
    tier: 2, price: 900, reward: 250, xp: 40,
    look: { hue: 25, body: 'long', pattern: 'chevron', legs: 6, antenna: 'straight', pincers: true },
    tip: 'An array indexed by a value from outside, with a missing (or half) range check.',
    summary: 'An array index comes from untrusted input and is used without checking it lies inside the array, or is checked on only one side.',
    impact: 'Out-of-range indices read or write memory outside the array: leaking data, corrupting state, or crashing.',
    spot: [
      'Every array access with a variable index: where does the index come from?',
      'A correct check covers both ends: idx >= 0 && idx < N.',
      'Signed indices need the lower bound check. Unsigned ones (like a uint8_t up to 255) still need the upper.'
    ],
    bad: 'int presets[8];\nint get(int slot) {\n    return presets[slot];\n}',
    good: 'int presets[8];\nint get(int slot) {\n    if (slot < 0 || slot >= 8)\n        return -1;\n    return presets[slot];\n}',
    famous: null
  },
  {
    key: 'path', name: 'Path Traversal', critter: 'Dot-Dot Centipede', cwe: 'CWE-22',
    tier: 3, price: 1300, reward: 300, xp: 50,
    look: { hue: 330, body: 'segmented', pattern: 'dots', legs: 'many', antenna: 'curly' },
    tip: 'A file path built from user input without blocking "../" or checking the final location.',
    summary: 'A file name from the user is joined onto a base directory. Sequences like "../" walk out of that directory to any file on the system.',
    impact: 'Attackers read files they should not (password databases, keys, configs) or overwrite files the program can write.',
    spot: [
      'Look for fopen / open / send_file with a path built by snprintf or strcat.',
      'Is the user part checked? Allowlisting safe characters is strongest.',
      'A prefix check like strncmp(path, "/srv/", 5) is not enough: "/srv/../etc/passwd" passes it.'
    ],
    bad: 'snprintf(p, sizeof(p),\n         "/www/%s", name);\nsend_file(fd, p);',
    good: 'if (!is_safe_name(name))  /* [a-z0-9_] */\n    return;\nsnprintf(p, sizeof(p),\n         "/www/%s", name);\nsend_file(fd, p);',
    famous: 'CVE-2021-41773: Apache HTTP Server 2.4.49 shipped a path normalisation bug that let requests reach files outside the web root.'
  },
  {
    key: 'null', name: 'NULL Dereference', critter: 'Null Gnat', cwe: 'CWE-476',
    tier: 3, price: 1800, reward: 350, xp: 55,
    look: { hue: 210, body: 'small', pattern: 'plain', legs: 6, antenna: 'straight', wings: true },
    tip: 'Using a pointer from malloc / getenv / a lookup without checking it for NULL.',
    summary: 'A function that can return NULL (malloc, getenv, a failed lookup) is used without checking, and the program then reads or writes through the NULL pointer.',
    impact: 'Usually an instant crash, which is a denial-of-service: an attacker who can make a lookup fail can knock the device over at will. In kernels and older systems it has sometimes been worse.',
    spot: [
      'malloc, calloc, strdup, fopen, getenv, find_*() can all return NULL.',
      'Follow the result: is it checked before the first -> or [ ] or strlen()?',
      'Comments like "returns NULL if not found" are a giant hint.'
    ],
    bad: 'char *home = getenv("HOME");\nsize_t n = strlen(home);',
    good: 'char *home = getenv("HOME");\nif (!home)\n    home = "/";\nsize_t n = strlen(home);',
    famous: null
  },
  {
    key: 'intof', name: 'Integer Overflow', critter: 'Wraparound Wasp', cwe: 'CWE-190',
    tier: 4, price: 2500, reward: 450, xp: 70,
    look: { hue: 50, body: 'wasp', pattern: 'stripes', legs: 6, antenna: 'straight', wings: true },
    tip: 'A size computed with * or + that can wrap around, then used for malloc or a bounds check.',
    summary: 'Arithmetic on sizes wraps around past the maximum value of its type, producing a small number. A later allocation or check trusts that small number.',
    impact: 'The program allocates or checks for far less memory than it actually uses, so a later copy or loop runs off the end of the buffer.',
    spot: [
      'Look at size math: count * size, a + b + 1, especially stored in 16/32-bit types.',
      'Ask: can an attacker make these operands large?',
      'Safe code checks before multiplying (n > MAX / size), or uses calloc(n, size).'
    ],
    bad: 'uint32_t sz = count * 64;\nchar *p = malloc(sz);',
    good: 'if (count > UINT32_MAX / 64)\n    return NULL;\nuint32_t sz = count * 64;\nchar *p = malloc(sz);',
    famous: 'The 2015 Stagefright bugs in Android\'s media library included integer overflows in MP4 parsing, reachable by just receiving a video.'
  },
  {
    key: 'sign', name: 'Signedness Bug', critter: 'Minus Mantis', cwe: 'CWE-195',
    tier: 4, price: 3200, reward: 500, xp: 80,
    look: { hue: 95, body: 'mantis', pattern: 'plain', legs: 6, antenna: 'straight' },
    tip: 'A signed length that can go negative, passes a "too big?" check, then becomes huge as size_t.',
    summary: 'A length is held in a signed type. A negative value slips past a "too big?" check, then gets converted to an enormous unsigned size when used.',
    impact: 'memcpy / read receive a size of billions, running far past the buffer and corrupting memory or crashing.',
    spot: [
      'Lengths stored in int, short, or (int8_t) casts.',
      'A check of only len > MAX with no len < 0.',
      'Then the same value is passed to memcpy / read / malloc, which take size_t.'
    ],
    bad: 'int len = recv_int(fd);\nif (len > 64) return -1;\nmemcpy(out, src, len);',
    good: 'int len = recv_int(fd);\nif (len < 0 || len > 64)\n    return -1;\nmemcpy(out, src, (size_t)len);',
    famous: null
  },
  {
    key: 'uninit', name: 'Uninitialized Memory', critter: 'Ghost Grub', cwe: 'CWE-457',
    tier: 4, price: 4000, reward: 550, xp: 85,
    look: { hue: 260, body: 'grub', pattern: 'dots', legs: 6, antenna: 'none', ghost: true },
    tip: 'A variable or struct used (or sent) on a path where it was never fully set.',
    summary: 'A variable or struct is read before every part of it has been given a value. In C, local variables start out holding whatever was left in that memory.',
    impact: 'Leftover stack data can leak out (old keys, pointers, other users\' data) or the program makes decisions based on garbage.',
    spot: [
      'Locals declared without = ... : is every path guaranteed to assign them?',
      'Structs filled field by field then sent whole (send, write, copy_to_user): what about the fields not set?',
      'Fix: initialise at declaration, or memset the struct first.'
    ],
    bad: 'struct status st;\nst.temp = read_temp();\nsend(sock, &st, sizeof(st), 0);',
    good: 'struct status st;\nmemset(&st, 0, sizeof(st));\nst.temp = read_temp();\nsend(sock, &st, sizeof(st), 0);',
    famous: null
  },
  {
    key: 'uaf', name: 'Use-After-Free', critter: 'Dangling Spider', cwe: 'CWE-416',
    tier: 5, price: 5000, reward: 700, xp: 100,
    look: { hue: 0, body: 'spider', pattern: 'plain', legs: 8, antenna: 'none' },
    tip: 'Memory is freed, but a pointer to it is still used afterwards.',
    summary: 'Memory is freed, but some pointer still refers to it and is used later. Meanwhile the allocator may have handed that memory to something else.',
    impact: 'The program reads or writes an object that now belongs to someone else, which can corrupt data or redirect program behaviour. UAF is among the most common causes of serious browser bugs.',
    spot: [
      'After every free(p): is p (or a copy of it) touched again?',
      'Global or struct-member pointers freed in one function and used in another.',
      'An if (p) check does not help unless p was set to NULL after free.'
    ],
    bad: 'free(s);\nlog_id(s->id);',
    good: 'int id = s->id;\nfree(s);\ns = NULL;\nlog_id(id);',
    famous: 'Use-after-free has been a leading root cause of high-severity security bugs in major web browsers for over a decade.'
  },
  {
    key: 'dfree', name: 'Double Free', critter: 'Twin Locust', cwe: 'CWE-415',
    tier: 5, price: 6000, reward: 750, xp: 105,
    look: { hue: 160, body: 'long', pattern: 'chevron', legs: 6, antenna: 'feather', wings: true, twin: true },
    tip: 'The same pointer reaches free() twice, often via an error path plus a cleanup label.',
    summary: 'The same block of memory is freed twice, usually once on an error path and again in shared cleanup code.',
    impact: 'The allocator\'s internal lists get corrupted, which can crash the program or let later allocations overlap in dangerous ways.',
    spot: [
      'Trace each path through the function: error branches, goto cleanup labels.',
      'Count the free() calls a pointer can reach on one path.',
      'Fix: free in one place only, and set the pointer to NULL after freeing.'
    ],
    bad: 'if (err) {\n    free(buf);\n    goto out;\n}\n...\nout:\n    free(buf);',
    good: 'if (err)\n    goto out;\n...\nout:\n    free(buf);\n    buf = NULL;',
    famous: 'Modern glibc detects many double frees and aborts with "free(): double free detected", a mitigation added because the bug class was so common.'
  },
  {
    key: 'toctou', name: 'TOCTOU Race', critter: 'Race Cricket', cwe: 'CWE-367',
    tier: 5, price: 8000, reward: 900, xp: 120,
    look: { hue: 15, body: 'cricket', pattern: 'stripes', legs: 6, antenna: 'long' },
    tip: 'A file is checked (access, stat) and then used (open) by name in a separate step.',
    summary: 'Time-of-check to time-of-use: a program checks a file (exists? allowed?) and then opens it by name later. Between the two steps the file can be swapped.',
    impact: 'An attacker swaps the file (e.g. for a symlink) in the gap, so a privileged program writes or reads a file it never meant to.',
    spot: [
      'access() or stat() on a path, followed by open() / fopen() of the same path.',
      '"Create if it does not exist" done as two steps instead of O_CREAT | O_EXCL.',
      'Fix: open first, then check the open handle (fstat), or use atomic flags.'
    ],
    bad: 'if (access(path, W_OK) == 0)\n    f = fopen(path, "w");',
    good: 'int fd = open(path,\n    O_WRONLY | O_NOFOLLOW);\nif (fd >= 0 && fstat_ok(fd))\n    f = fdopen(fd, "w");',
    famous: 'Dirty COW (CVE-2016-5195) was a race condition in the Linux kernel\'s copy-on-write handling that went unnoticed for about nine years.'
  }
];

window.SNIPPETS = [
  // ---------- overflow ----------
  { type: 'overflow', code:
`void set_name(const char *input) {
    char name[16];
    strcpy(name, input); //@BUG
    printf("Hello, %s\\n", name);
}`,
    why: 'strcpy copies until it finds a NUL byte in input. It never checks that name only holds 16 bytes, so a longer input runs past the end of name into neighbouring stack memory.',
    fix: 'snprintf(name, sizeof(name), "%s", input);' },
  { type: 'overflow', code:
`void read_command(void) {
    char cmd[32];
    printf("> ");
    gets(cmd); //@BUG
    handle_command(cmd);
}`,
    why: 'gets() has no size parameter at all: it reads until a newline, however long the line is. It is so dangerous it was removed from the C standard in C11.',
    fix: 'fgets(cmd, sizeof(cmd), stdin);' },
  { type: 'overflow', code:
`void log_event(const char *user, int code) {
    char line[64];
    sprintf(line, "[%s] event %d", //@BUG
            user, code); //@BUG
    write_log(line);
}`,
    why: 'sprintf writes as many bytes as the formatted text needs. user has no length limit, so the result can be far longer than the 64-byte line buffer.',
    fix: 'snprintf(line, sizeof(line), "[%s] event %d", user, code);' },
  { type: 'overflow', code:
`void show_welcome(const char *nick) {
    char msg[40] = "Welcome back, ";
    strcat(msg, nick); //@BUG
    show_banner(msg);
}`,
    why: 'strcat appends nick after the 14 bytes already in msg without checking the remaining space. Any nick longer than 25 characters overflows msg.',
    fix: 'snprintf(msg, sizeof(msg), "Welcome back, %s", nick);' },
  { type: 'overflow', code:
`int read_ssid(void) {
    char ssid[33];
    if (scanf("%s", ssid) != 1) //@BUG
        return -1;
    return wifi_join(ssid);
}`,
    why: 'scanf("%s") reads a whole word with no length limit. A word longer than 32 characters overflows ssid.',
    fix: 'scanf("%32s", ssid)  /* width = size - 1 */' },

  // ---------- fmt ----------
  { type: 'fmt', code:
`void show_status(const char *msg) {
    char out[128];
    snprintf(out, sizeof(out), "%s", msg); //@SAFE: snprintf is bounded by sizeof(out) and the format is a constant "%s", so this line is fine.
    printf(out); //@BUG
}`,
    why: 'out holds user text and is passed as printf\'s format string. Any %x, %s or %n inside it is interpreted by printf, which then reads (or writes) memory it was never given.',
    fix: 'printf("%s", out);' },
  { type: 'fmt', code:
`void log_login(const char *username) {
    fprintf(logfile, "login: ");
    fprintf(logfile, username); //@BUG
    fprintf(logfile, "\\n");
}`,
    why: 'username is used as the format string of fprintf. A user named "%x%x%x" makes the log leak memory instead of their name.',
    fix: 'fprintf(logfile, "%s", username);' },
  { type: 'fmt', code:
`void report_error(int code, const char *detail) {
    if (code == 0)
        return;
    syslog(LOG_ERR, detail); //@BUG
    error_count++;
}`,
    why: 'syslog\'s second argument is a format string, just like printf\'s. Passing detail directly lets % directives inside it be interpreted.',
    fix: 'syslog(LOG_ERR, "%s", detail);' },
  { type: 'fmt', code:
`void set_title(const char *t) {
    char title[48];
    snprintf(title, sizeof(title), t); //@BUG
    lcd_print(title);
}`,
    why: 'snprintf is length-safe, but here t is the FORMAT argument. The size limit stops overflow; it does not stop % directives in t being interpreted.',
    fix: 'snprintf(title, sizeof(title), "%s", t);' },

  // ---------- cmdi ----------
  { type: 'cmdi', code:
`void ping_host(const char *host) {
    char cmd[128];
    snprintf(cmd, sizeof(cmd), //@BUG
             "ping -c 1 %s", host); //@BUG
    system(cmd); //@BUG
}`,
    why: 'host goes straight into a shell command line. A host value containing ; or | or $( ) makes the shell run extra commands. snprintf prevents overflow but not injection.',
    fix: 'Allowlist host (letters, digits, . and -), then run ping via execv() with an argument array so no shell is involved.' },
  { type: 'cmdi', code:
`void lookup_user(const char *name) {
    char cmd[96];
    snprintf(cmd, sizeof(cmd), //@BUG
             "grep '%s' /etc/users", name); //@BUG
    FILE *p = popen(cmd, "r"); //@BUG
    if (!p)
        return;
    print_output(p);
    pclose(p);
}`,
    why: 'The single quotes look protective, but name can contain a quote of its own, close the string, and append more shell commands. popen runs the whole thing via /bin/sh.',
    fix: 'Do not shell out: open /etc/users with fopen() and search it in C.' },
  { type: 'cmdi', code:
`int set_timezone(const char *tz) {
    char cmd[80];
    strcpy(cmd, "set-tz "); //@SAFE: Copying a short constant into an 80-byte buffer is fine.
    strncat(cmd, tz, //@BUG
            sizeof(cmd) - strlen(cmd) - 1); //@BUG
    return system(cmd); //@BUG
}`,
    why: 'The length handling is correct (strncat is bounded), but tz is user input handed to system(). "UTC; reboot" runs two commands.',
    fix: 'Validate tz against the list of known zone names, then call the timezone API directly instead of a shell.' },

  // ---------- creds ----------
  { type: 'creds', code:
`int check_login(const char *user, const char *pw) {
    if (strcmp(user, "admin") == 0 && //@BUG
        strcmp(pw, "toast1234") == 0) //@BUG
        return 1;
    return lookup_account(user, pw);
}`,
    why: 'A built-in admin password is shipped inside every copy of the firmware. Anyone who dumps the binary finds it, and owners can never change it.',
    fix: 'Remove the backdoor account; check passwords only against per-device salted hashes.' },
  { type: 'creds', code:
`#define API_KEY "sk_live_9f2c41aa07be" //@BUG

int upload_stats(const char *json) {
    return http_post(STATS_URL,
                     API_KEY, json); //@BUG
}`,
    why: 'The cloud API key is compiled into the firmware. Extracting it lets anyone impersonate every device and talk to the vendor\'s backend.',
    fix: 'Give each device its own credential, provisioned at manufacture or on first setup, kept in secure storage.' },
  { type: 'creds', code:
`static const uint8_t fw_key[16] = { //@BUG
    0x2b, 0x7e, 0x15, 0x16, 0x28, 0xae, //@BUG
    0xd2, 0xa6, 0xab, 0xf7, 0x15, 0x88, //@BUG
    0x09, 0xcf, 0x4f, 0x3c //@BUG
};

int decrypt_config(uint8_t *buf, size_t len) {
    return aes_decrypt(buf, len, fw_key);
}`,
    why: 'The encryption key is a constant in the binary, so it is the same on every device and anyone with the firmware can decrypt any config. (Bonus: this is the example key printed in the AES standard!)',
    fix: 'Derive a per-device key from a hardware-protected secret instead of embedding one.' },

  // ---------- obo ----------
  { type: 'obo', code:
`void store_serial(const char *src) {
    char serial[16];
    for (int i = 0; i <= 16; i++) //@BUG
        serial[i] = src[i];
    save_serial(serial);
}`,
    why: 'serial has 16 elements, indices 0..15. The loop condition i <= 16 runs 17 times, and the last write lands one byte past the end of the array.',
    fix: 'for (int i = 0; i < 16; i++)' },
  { type: 'obo', code:
`void set_label(const char *in) {
    char label[32];
    strncpy(label, in, sizeof(label));
    label[sizeof(label)] = '\\0'; //@BUG
    draw_label(label);
}`,
    why: 'label[sizeof(label)] is label[32], one past the last valid index (31). The "safety" terminator is itself written out of bounds.',
    fix: 'strncpy(label, in, sizeof(label) - 1); label[sizeof(label) - 1] = \'\\0\';' },
  { type: 'obo', code:
`char *dup_name(const char *name) {
    size_t n = strlen(name);
    char *copy = malloc(n); //@BUG
    if (!copy)
        return NULL;
    memcpy(copy, name, n + 1); //@BUG
    return copy;
}`,
    why: 'strlen does not count the NUL terminator. The buffer is n bytes but n + 1 bytes are copied into it, one too many.',
    fix: 'char *copy = malloc(n + 1);' },

  // ---------- index ----------
  { type: 'index', code:
`int presets[8];

void set_preset(int slot, int temp) {
    if (temp < 0 || temp > 300) //@SAFE: This range check is on temp, the value, and it is correct. The problem is that the index is never checked.
        return;
    presets[slot] = temp; //@BUG
}`,
    why: 'temp is range-checked, but slot (which comes from the app) is not. Any slot outside 0..7 writes outside the presets array.',
    fix: 'if (slot < 0 || slot >= 8) return;' },
  { type: 'index', code:
`const char *mode_name(int mode) {
    static const char *names[] = {
        "off", "eco", "boost"
    };
    if (mode > 2) //@BUG
        return "unknown";
    return names[mode]; //@BUG
}`,
    why: 'Only the upper bound is checked. A negative mode passes the check and reads memory before the start of names[].',
    fix: 'if (mode < 0 || mode > 2) return "unknown";' },
  { type: 'index', code:
`uint8_t volume[4];

void on_packet(const uint8_t *pkt) {
    uint8_t ch = pkt[0];
    uint8_t level = pkt[1];
    volume[ch] = level; //@BUG
}`,
    why: 'ch comes straight from a network packet and can be anything from 0 to 255, but volume only has 4 entries.',
    fix: 'if (ch >= 4) return;' },

  // ---------- path ----------
  { type: 'path', code:
`void serve_file(int fd, const char *name) {
    char path[256];
    snprintf(path, sizeof(path), //@BUG
             "/var/www/%s", name); //@BUG
    send_file(fd, path); //@BUG
}`,
    why: 'name is attached to /var/www/ unchecked. A request for "../../etc/shadow" walks out of the web root.',
    fix: 'Reject names containing "/" or "..", or resolve with realpath() and confirm the result still starts with /var/www/.' },
  { type: 'path', code:
`int read_doc(int fd, const char *path) {
    if (strncmp(path, "/srv/docs/", 10) != 0) //@BUG
        return -1;
    return send_file(fd, path); //@BUG
}`,
    why: 'The prefix check passes "/srv/docs/../../etc/passwd": it starts with the right characters but resolves elsewhere.',
    fix: 'realpath() the path first, then check the resolved path\'s prefix.' },
  { type: 'path', code:
`int save_avatar(const char *user,
                const uint8_t *data, size_t len) {
    char path[128];
    snprintf(path, sizeof(path), //@BUG
             "/data/avatars/%s.png", user); //@BUG
    FILE *f = fopen(path, "wb"); //@BUG
    if (!f)
        return -1;
    fwrite(data, 1, len, f);
    fclose(f);
    return 0;
}`,
    why: 'A username like "../../etc/cron.d/x" makes the program create or overwrite a file outside the avatars folder.',
    fix: 'Name the file by a numeric user id, or allowlist [a-z0-9_] in user.' },

  // ---------- null ----------
  { type: 'null', code:
`struct config *load_config(void) {
    struct config *c = malloc(sizeof(*c)); //@BUG
    c->volume = 5; //@BUG
    c->mode = MODE_ECO;
    return c;
}`,
    why: 'malloc returns NULL when memory runs out, and the result is used immediately without a check.',
    fix: 'if (!c) return NULL;' },
  { type: 'null', code:
`void apply_theme(const char *name) {
    /* returns NULL if not found */
    struct theme *t = find_theme(name); //@BUG
    set_colors(t->fg, t->bg); //@BUG
}`,
    why: 'find_theme returns NULL for an unknown name (the comment even says so) and t is used without checking. Any unknown theme name crashes the device.',
    fix: 'if (!t) t = &default_theme;' },
  { type: 'null', code:
`void init_paths(void) {
    const char *home = getenv("HOME"); //@BUG
    char cfg[128];
    if (strlen(home) > 100) //@BUG
        return;
    snprintf(cfg, sizeof(cfg), "%s/.toastrc", home); //@SAFE: Bounded by sizeof(cfg) with a constant format, so this line is fine.
    load_rc(cfg);
}`,
    why: 'getenv returns NULL when the variable is not set, and strlen(NULL) crashes.',
    fix: 'if (!home) return;' },

  // ---------- intof ----------
  { type: 'intof', code:
`struct rec *alloc_records(uint32_t count) {
    uint32_t size = count * sizeof(struct rec); //@BUG
    struct rec *r = malloc(size);
    if (!r)
        return NULL;
    for (uint32_t i = 0; i < count; i++)
        init_rec(&r[i]);
    return r;
}`,
    why: 'A large count makes count * sizeof(struct rec) wrap past 2^32 to a small number. malloc gets a tiny size, but the loop still initialises count records, far past the end.',
    fix: 'if (count > UINT32_MAX / sizeof(struct rec)) return NULL;  /* or calloc */' },
  { type: 'intof', code:
`int append(struct msg *m,
           const uint8_t *d, uint16_t len) {
    uint16_t total = m->used + len; //@BUG
    if (total > m->cap)
        return -1;
    memcpy(m->buf + m->used, d, len);
    m->used = total;
    return 0;
}`,
    why: 'total is only 16 bits. used + len above 65535 wraps to a small value that passes the capacity check, then memcpy copies the full len bytes.',
    fix: 'if (len > m->cap - m->used) return -1;' },
  { type: 'intof', code:
`/* la and lb come from a packet header */
char *join(const char *a, size_t la,
           const char *b, size_t lb) {
    char *out = malloc(la + lb + 1); //@BUG
    if (!out)
        return NULL;
    memcpy(out, a, la);
    memcpy(out + la, b, lb);
    out[la + lb] = '\\0';
    return out;
}`,
    why: 'With attacker-chosen lengths, la + lb + 1 can wrap around to a tiny number. The allocation succeeds but the memcpys write the full lengths.',
    fix: 'if (la > SIZE_MAX - 1 - lb) return NULL;' },

  // ---------- sign ----------
  { type: 'sign', code:
`int read_name(int fd, char out[64]) {
    int len = recv_int(fd);
    if (len > 64) //@BUG
        return -1;
    memcpy(out, rx_buf, len); //@BUG
    return len;
}`,
    why: 'len is signed. A negative length like -1 passes the "> 64" check, then memcpy converts it to size_t: 18446744073709551615 bytes.',
    fix: 'if (len < 0 || len > 64) return -1;' },
  { type: 'sign', code:
`uint8_t value[128];

int parse_tlv(const uint8_t *p, size_t avail) {
    if (avail < 2)
        return -1;
    int len = (int8_t)p[1]; //@BUG
    if (len > (int)avail - 2 || len > 128)
        return -1;
    memcpy(value, p + 2, len); //@BUG
    return len + 2;
}`,
    why: 'The length byte is cast to a signed int8_t, so 0xFF becomes -1. Negative lengths pass both checks, and memcpy turns -1 into a gigantic size.',
    fix: 'size_t len = p[1];  /* unsigned: 0..255 */' },

  // ---------- uninit ----------
  { type: 'uninit', code:
`int get_mode(const char *s) {
    int mode; //@BUG
    if (strcmp(s, "eco") == 0)
        mode = 1;
    else if (strcmp(s, "boost") == 0)
        mode = 2;
    return mode; //@BUG
}`,
    why: 'If s is neither "eco" nor "boost", mode is never assigned and the function returns whatever was left in that stack slot.',
    fix: 'int mode = 0;' },
  { type: 'uninit', code:
`/* struct status {
 *   int temp; int door; char note[24];
 * }; */
void send_status(int sock) {
    struct status st; //@BUG
    st.temp = read_temp();
    st.door = door_open();
    send(sock, &st, sizeof(st), 0); //@BUG
}`,
    why: 'note[] is never filled in, but the whole struct is sent. Those 24 bytes are leftover stack memory, leaked to the network.',
    fix: 'memset(&st, 0, sizeof(st));  /* before filling fields */' },

  // ---------- uaf ----------
  { type: 'uaf', code:
`void close_session(struct session *s) {
    free(s->buf);
    free(s);
    log_msg("closed %d", s->id); //@BUG
}`,
    why: 's->id is read after s was freed. That memory may already have been handed to another allocation.',
    fix: 'Read s->id into a local before free(s), or log before freeing.' },
  { type: 'uaf', code:
`void remove_device(struct device *d) {
    list_unlink(d);
    free(d);
    if (d->on_remove) //@BUG
        d->on_remove(); //@BUG
}`,
    why: 'd is freed and then its on_remove function pointer is read and called. If the memory has been reused, this calls whatever pointer now sits there.',
    fix: 'Call d->on_remove() first, then free(d).' },
  { type: 'uaf', code:
`struct user *current;

void logout(void) {
    free(current); //@BUG
}

void show_profile(void) {
    if (current)
        print_user(current); //@BUG
}`,
    why: 'logout frees current but leaves the pointer set. The if (current) check in show_profile still passes, so it prints freed memory.',
    fix: 'free(current); current = NULL;' },

  // ---------- dfree ----------
  { type: 'dfree', code:
`int process(const char *in) {
    char *buf = strdup(in);
    if (!buf)
        return -1;
    if (validate(buf) < 0) {
        free(buf); //@BUG
        goto out;
    }
    handle(buf);
out:
    free(buf); //@BUG
    return 0;
}`,
    why: 'When validation fails, buf is freed and then the goto lands on the cleanup label, which frees it a second time.',
    fix: 'Remove the free() in the error branch; let the out: label free it once.' },
  { type: 'dfree', code:
`void shutdown_dev(struct dev *d) {
    free(d->fw); //@BUG
    if (d->state == DEV_ERROR) {
        log_error(d);
        free(d->fw); //@BUG
    }
    free(d);
}`,
    why: 'd->fw is always freed at the top, and freed again when the device is in the error state.',
    fix: 'Delete the second free(), or set d->fw = NULL after the first one.' },

  // ---------- toctou ----------
  { type: 'toctou', code:
`int write_report(const char *path, const char *t) {
    if (access(path, W_OK) != 0) //@BUG
        return -1;
    FILE *f = fopen(path, "w"); //@BUG
    if (!f)
        return -1;
    fputs(t, f);
    fclose(f);
    return 0;
}`,
    why: 'access() checks the file, then fopen() looks the path up again. In between, the file can be replaced (e.g. with a symlink to a protected file) and the check no longer applies.',
    fix: 'open() the file directly (with O_NOFOLLOW) and check the opened descriptor with fstat().' },
  { type: 'toctou', code:
`int save_cache(const char *data) {
    struct stat st;
    if (stat("/tmp/toast.cache", &st) == 0) //@BUG
        return 0; /* already exists */
    int fd = open("/tmp/toast.cache", //@BUG
                  O_WRONLY | O_CREAT, 0644); //@BUG
    if (fd < 0)
        return -1;
    write(fd, data, strlen(data));
    close(fd);
    return 0;
}`,
    why: '"Does it exist? No? Create it." is two steps. Another user can create /tmp/toast.cache (or a symlink) in between, and open() follows it.',
    fix: 'open(path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, 0644) does check-and-create atomically.' }
];

window.DECOYS = [
  { near: 'overflow', code:
`void set_hostname(const char *in) {
    char host[32];
    snprintf(host, sizeof(host), "%s", in); //@SAFE: snprintf never writes more than sizeof(host) bytes and always NUL-terminates.
    apply_hostname(host);
}` },
  { near: 'fmt', code:
`void show_message(const char *msg) {
    if (!msg)
        return;
    printf("%s\\n", msg); //@SAFE: The format string is a constant. msg is only an argument, so % signs in it are printed literally.
    display_refresh();
}` },
  { near: 'overflow', code:
`int read_pin(char *pin, size_t len) {
    if (!fgets(pin, len, stdin)) //@SAFE: fgets reads at most len - 1 bytes and NUL-terminates, so it cannot overflow pin.
        return -1;
    pin[strcspn(pin, "\\n")] = '\\0'; //@SAFE: strcspn returns an index inside the string (at most its length), so this write stays in bounds.
    return 0;
}` },
  { near: 'obo', code:
`uint8_t max_reading(const uint8_t *r, size_t n) {
    uint8_t best = 0;
    for (size_t i = 0; i < n; i++) //@SAFE: i < n visits exactly the indices 0..n-1. No fencepost error here.
        if (r[i] > best)
            best = r[i];
    return best;
}` },
  { near: 'index', code:
`int get_channel(int ch) {
    if (ch < 0 || ch >= NUM_CHANNELS) //@SAFE: Both the lower and the upper bound are checked before the array is indexed.
        return -1;
    return channels[ch]; //@SAFE: Only reached after the full range check above.
}` },
  { near: 'null', code:
`struct timer *new_timer(int secs) {
    struct timer *t = calloc(1, sizeof(*t)); //@SAFE: calloc zero-fills the struct and the result is NULL-checked right below.
    if (!t)
        return NULL;
    t->secs = secs;
    return t;
}` },
  { near: 'uaf', code:
`void drop_cache(struct cache *c) {
    free(c->data); //@SAFE: Freed once, and the pointer is cleared on the very next line.
    c->data = NULL; //@SAFE: Clearing the pointer after free means later code sees it is gone.
    c->len = 0;
}` },
  { near: 'cmdi', code:
`void reboot_device(void) {
    sync();
    system("/sbin/reboot"); //@SAFE: The command is a constant string. No user input reaches the shell, so nothing can be injected.
}` },
  { near: 'path', code:
`int open_preset(const char *name) {
    char path[128];
    if (!is_alnum_str(name)) //@SAFE: Only letters and digits are allowed, so the name cannot contain "/" or "..".
        return -1;
    snprintf(path, sizeof(path), //@SAFE: name was allowlisted above, and snprintf is bounded.
             "/presets/%s.json", name);
    return load_json(path);
}` },
  { near: 'intof', code:
`int16_t *alloc_samples(size_t n) {
    if (n > SIZE_MAX / sizeof(int16_t)) //@SAFE: This checks that the multiplication cannot overflow before it happens.
        return NULL;
    return malloc(n * sizeof(int16_t)); //@SAFE: Safe because of the overflow check above; callers check for NULL.
}` },
  { near: 'creds', code:
`int verify_pin(const char *pin) {
    uint8_t h[32];
    sha256(pin, strlen(pin), h);
    return ct_equal(h, stored_pin_hash, 32); //@SAFE: Compares against a per-device hash from secure storage, in constant time. No secret in the code.
}` },
  { near: 'obo', code:
`void set_ssid(struct wifi *w, const char *s) {
    strncpy(w->ssid, s, sizeof(w->ssid) - 1); //@SAFE: Copies at most size - 1 bytes, leaving room for the terminator.
    w->ssid[sizeof(w->ssid) - 1] = '\\0'; //@SAFE: sizeof - 1 is the LAST valid index, so this is in bounds.
}` },
  { near: 'toctou', code:
`int create_lock(void) {
    int fd = open("/run/toastd.lock", //@SAFE: O_EXCL makes "check if it exists and create it" one atomic step, so there is no race window.
                  O_WRONLY | O_CREAT | O_EXCL, 0600);
    if (fd < 0)
        return -1;
    return fd;
}` },
  { near: 'uninit', code:
`int parse_speed(const char *s) {
    int speed = 0; //@SAFE: Initialized at declaration, so every path returns a defined value.
    if (strcmp(s, "fast") == 0)
        speed = 3;
    else if (strcmp(s, "slow") == 0)
        speed = 1;
    return speed;
}` },
  { near: 'uninit', code:
`void send_heartbeat(int sock) {
    struct beat b;
    memset(&b, 0, sizeof(b)); //@SAFE: Zeroing the whole struct first means no leftover stack bytes are sent.
    b.uptime = uptime_secs();
    send(sock, &b, sizeof(b), 0); //@SAFE: Every byte of b was set (memset), so nothing leaks.
}` },
  { near: 'sign', code:
`int read_field(const uint8_t *p, size_t avail,
               uint8_t out[FIELD_MAX]) {
    if (avail < 1)
        return -1;
    size_t len = p[0]; //@SAFE: p[0] is an unsigned byte and len is size_t, so it is 0..255 and never negative.
    if (len > avail - 1 || len > FIELD_MAX) //@SAFE: avail >= 1 was checked, so avail - 1 cannot wrap, and both limits are enforced.
        return -1;
    memcpy(out, p + 1, len);
    return (int)len;
}` },
  { near: null, code:
`int clamp_temp(int t) {
    if (t < MIN_TEMP)
        return MIN_TEMP;
    if (t > MAX_TEMP)
        return MAX_TEMP;
    return t;
}` },
  { near: null, code:
`void blink_led(int times) {
    for (int i = 0; i < times; i++) {
        led_on();
        sleep_ms(100);
        led_off();
        sleep_ms(100);
    }
}` },
  { near: 'null', code:
`const char *get_lang(void) {
    const char *l = getenv("LANG");
    if (l == NULL) //@SAFE: getenv's NULL result is handled before the value is used.
        return "en";
    return l;
}` },
  { near: 'dfree', code:
`int rename_item(struct item *it, const char *n) {
    char *copy = strdup(n);
    if (!copy)
        return -1;
    free(it->name); //@SAFE: The old name is freed exactly once and immediately replaced by the new copy.
    it->name = copy;
    return 0;
}` },
  { near: 'fmt', code:
`void check_temp(int t) {
    if (t > MAX_TEMP) {
        syslog(LOG_WARNING, "overheat: %d", t); //@SAFE: The format string is a constant; t is just an argument.
        heater_off();
    }
}` },
  { near: 'overflow', code:
`void save_mac(struct cfg *c, const uint8_t *mac) {
    memcpy(c->mac, mac, sizeof(c->mac)); //@SAFE: Copies exactly the destination's own size (6 bytes for a MAC address).
    c->dirty = 1;
}` },
  { near: 'uaf', code:
`void free_list(struct node *n) {
    while (n) {
        struct node *next = n->next; //@SAFE: The next pointer is saved BEFORE n is freed, so freed memory is never read.
        free(n);
        n = next;
    }
}` },
  { near: null, code:
`static int fan_speed(int temp) {
    if (temp > 80)
        return 3;
    if (temp > 60)
        return 2;
    return temp > 40 ? 1 : 0;
}` },
  { near: 'path', code:
`int load_firmware(int slot) {
    static const char *files[] = {
        "/fw/a.bin", "/fw/b.bin"
    };
    if (slot != 0 && slot != 1) //@SAFE: The index is limited to exactly 0 or 1, and the paths are constants.
        return -1;
    return flash_file(files[slot]);
}` }
];

window.DEVICES = [
  ['ToastMaster 3000', 'toastd.c'], ['SmartLock Pro', 'lockd.c'],
  ['Karaoke Bot', 'karaoke.c'], ['FitBand 2', 'band_fw.c'],
  ['Gossip Fridge', 'fridge.c'], ['PetCam Mini', 'petcam.c'],
  ['BrewBot', 'brewd.c'], ['GlowBulb', 'bulb.c'],
  ['Robo-Vac S', 'vacuum.c'], ['ThermoNest', 'thermo.c'],
  ['Plant-o-Matic', 'plantd.c'], ['Mirror Mirror', 'mirror.c'],
  ['DingDong Cam', 'doorbell.c'], ['AquaFeeder', 'feeder.c']
];

window.RANKS = [
  [1, 'Intern'], [3, 'Junior Researcher'], [5, 'Bug Hunter'],
  [8, 'Senior Researcher'], [12, 'Principal Researcher'], [16, 'Living Legend']
];

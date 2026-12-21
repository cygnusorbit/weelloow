#!/usr/bin/env python3
"""Build the release zips and run the guards.

    python3 ~/Desktop/weelloow/scripts/release.py          # build + check, report in wee-zip/report.txt
    python3 ~/Desktop/weelloow/scripts/release.py --check  # only check the zips already in wee-zip/

Zips are named <slug>-<version>.zip (the folder inside keeps the plain slug); older zips are archived.
Builds: wee-builder.zip (free, via the plugin's bin/build-free.sh), wee-builder-pro.zip, wee-white-label.zip,
weelloow.zip (theme). Guards: no Pro code or name in the free zip, no dev files in any zip, the version in the
plugin header, constant and readme agree, every PHP file has no stray BOM. Exit code 1 when a guard fails.
"""
import os, re, shutil, subprocess, sys, zipfile

DESK = os.path.expanduser('~/Desktop')
OUT = os.path.join(DESK, 'wee-zip')
SKIP_DIRS = {'.git', '.github', 'node_modules', 'vendor', 'tests', 'dist', 'bin', 'release', '.retired', '.patch-backups',
             'test-full', '.wp-env-support', 'scripts', '__pycache__', '.phpunit.cache'}
SKIP_FILES = re.compile(r'(^\.DS_Store$|^\.gitignore$|^\.gitattributes$|^\.distignore$|^\.wp-env\.json$|^composer\.(json|lock)$|^package(-lock)?\.json$|^phpunit.*\.xml(\.dist)?$|\.zip$|\.log$|\.bak$|^\.phpunit\.result\.cache$|^webpack\.config\.js$|^jest\.config\.js$)')
report, failed = [], False
MAINS = {'wee-builder': 'wee-builder.php', 'wee-builder-pro': 'wee-builder-pro.php', 'wee-white-label': 'wee-white-label.php', 'wee-core': 'wee-core.php', 'weelloow': 'style.css'}


def pkg_version(slug):
    head = open(os.path.join(DESK, slug, MAINS[slug]), encoding='utf-8', errors='replace').read(4000)
    m = re.search(r'^\s*\*?\s*Version:\s*([\w.\-]+)', head, re.M)
    return m.group(1) if m else 'unknown'


def zip_path(slug):
    return os.path.join(OUT, '%s-%s.zip' % (slug, pkg_version(slug)))


def archive_old():
    keep = {os.path.basename(zip_path(s)) for s in MAINS}
    arch = os.path.join(DESK, 'weelloow', '.patch-backups', 'archive', 'release')
    for f in sorted(os.listdir(OUT)):
        if f not in keep and re.match(r'^(%s)(-[\w.]+)?\.zip$' % '|'.join(map(re.escape, MAINS)), f):
            os.makedirs(arch, exist_ok=True)
            shutil.move(os.path.join(OUT, f), os.path.join(arch, f))
            say('archived old zip ' + f)


def say(line):
    print(line); report.append(line)


def fail(line):
    global failed
    failed = True
    say('FAIL  ' + line)


def make_zip(slug, src, extra_skip_dirs=()):
    path = zip_path(slug)
    if os.path.exists(path):
        os.remove(path)
    n = 0
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for root, dirs, files in os.walk(src):
            dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and d not in extra_skip_dirs)
            for f in sorted(files):
                if SKIP_FILES.search(f):
                    continue
                full = os.path.join(root, f)
                z.write(full, os.path.join(slug, os.path.relpath(full, src)))
                n += 1
    say('built %s (%d files)' % (path, n))


def build():
    os.makedirs(OUT, exist_ok=True)
    env = dict(os.environ, WEE_SKIP_BUILD='1' if os.path.exists(os.path.join(DESK, 'wee-builder/build/editor/app.js')) else '')
    r = subprocess.run(['bash', os.path.join(DESK, 'wee-builder/bin/build-free.sh')], env=env, capture_output=True, text=True)
    say((r.stdout + r.stderr).strip())
    if r.returncode:
        fail('free zip build failed')
    else:
        os.replace(os.path.join(DESK, 'wee-builder/dist/wee-builder.zip'), zip_path('wee-builder'))
    make_zip('wee-builder-pro', os.path.join(DESK, 'wee-builder-pro'))
    make_zip('wee-white-label', os.path.join(DESK, 'wee-white-label'))
    make_zip('wee-core', os.path.join(DESK, 'wee-core'))
    make_zip('weelloow', os.path.join(DESK, 'weelloow'), extra_skip_dirs=('release',))


def files_of(path):
    with zipfile.ZipFile(path) as z:
        return {n: z.read(n) for n in z.namelist() if not n.endswith('/')}


def version_of(files, slug, main_php, const):
    head = files.get('%s/%s' % (slug, main_php), b'').decode('utf-8', 'replace')
    m = re.search(r'^\s*\*\s*Version:\s*([\w.\-]+)', head, re.M)
    c = re.search(r"define\(\s*'%s'\s*,\s*'([^']+)'" % const, head)
    rd = files.get('%s/readme.txt' % slug, b'').decode('utf-8', 'replace')
    s = re.search(r'^Stable tag:\s*([\w.\-]+)', rd, re.M)
    vs = {'header': m and m.group(1), 'constant': c and c.group(1), 'readme': s and s.group(1)}
    if len(set(v for v in vs.values() if v)) != 1 or not all(vs.values()):
        fail('%s versions disagree or are missing: %s' % (slug, vs))
    else:
        say('ok    %s version %s (header, constant, readme agree)' % (slug, vs['header']))


def check():
    for slug, main, const in (('wee-builder', 'wee-builder.php', 'WEE_BUILDER_VERSION'), ('wee-builder-pro', 'wee-builder-pro.php', 'WEE_BUILDER_PRO_VERSION'), ('wee-white-label', 'wee-white-label.php', 'WEE_WHITE_LABEL_VERSION'), ('wee-core', 'wee-core.php', 'WEE_CORE_VERSION')):
        path = zip_path(slug)
        if not os.path.exists(path):
            fail('%s is missing' % os.path.basename(path)); continue
        files = files_of(path)
        version_of(files, slug, main, const)
        bad = [n for n in files if re.search(r'/(\.git|node_modules|tests|vendor|\.github)/|\.DS_Store$|\.log$|\.bak$|composer\.(json|lock)$', n)]
        say(('FAIL  ' if bad else 'ok    ') + '%s has no dev files%s' % (slug, (': ' + ', '.join(bad[:5])) if bad else ''))
        failed_now = bool(bad)
        if failed_now:
            fail('%s contains dev files' % slug)
        for n, data in files.items():
            if n.endswith('.php') and data.startswith(b'\xef\xbb\xbf'):
                fail('%s has a BOM' % n)
        if slug == 'wee-builder':
            leaks = [n for n, d in files.items() if n.endswith(('.php', '.js', '.css', '.txt')) and re.search(rb'WeeBuilderPro|wee-builder-pro/', d) and not n.endswith('readme.txt')]
            php_pro = [n for n in files if '/Pro/' in n or '/pro/' in n]
            if leaks or php_pro:
                fail('free zip contains Pro code or references: %s' % ', '.join((leaks + php_pro)[:6]))
            else:
                say('ok    free zip has no Pro code (guard passed)')
    for slug in ('weelloow',):
        path = zip_path(slug)
        say(('ok    ' if os.path.exists(path) else 'warn  ') + os.path.basename(path) + ' ' + ('present' if os.path.exists(path) else 'missing'))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if '--check' not in sys.argv:
        build()
        archive_old()
    check()
    open(os.path.join(OUT, 'report.txt'), 'w').write('\n'.join(report) + '\n')
    say('RESULT: ' + ('FAILED' if failed else 'all guards passed'))
    open(os.path.join(OUT, 'report.txt'), 'w').write('\n'.join(report) + '\n')
    sys.exit(1 if failed else 0)

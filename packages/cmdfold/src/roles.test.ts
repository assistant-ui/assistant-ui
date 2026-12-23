import { describe, expect, it } from "vitest";
import { fold as foldCommand } from "./index.ts";
import { roleOf, rolesIn, type PlacedCommand } from "./roles.ts";

const fold = (command: string) => foldCommand(command).text;

/** Each non-structure line of a folded command as one command. */
function placed(lines: string[]): PlacedCommand[] {
  return lines.flatMap((text, line) =>
    /^\s*(?:done|fi|esac|\}|\)|else)\W*$/.test(text) || !text.trim()
      ? []
      : [{ line, endLine: line, text: text.trim() }],
  );
}

describe("roleOf", () => {
  it.each([
    "echo # `rm x`",
    "echo $'`rm x`'",
    "echo $'a\\'`rm x`'",
    "[[ -n $'a\\'`rm x`' ]]",
    "files=($'a\\'`rm x`')",
    'echo "`printf \\"%s; rm x\\"`"',
    ": <<`mktemp`\n`mktemp`\n",
    ": <<-`mktemp`\n`mktemp`\n",
    ': <<"`mktemp`"\n`mktemp`\n',
  ])(
    "keeps literal backticks and quoted arguments in %j as reads",
    (command) => {
      expect(foldCommand(command).role).toBe("read");
    },
  );

  it.each(['echo "`rm x`"', ": <<<`rm x`", 'echo "`printf \\"%s\\"; rm x`"'])(
    "counts substitutions in %j as edits",
    (command) => {
      expect(foldCommand(command).role).toBe("edit");
    },
  );

  it.each([
    "case x in `mktemp`) echo match;; esac",
    "case x in a) echo a;; b|`mktemp`) echo b;; esac",
    "case x in\n  `mktemp`) echo match;;\nesac",
  ])("counts substitutions in case patterns in %j", (command) => {
    expect(foldCommand(command).role).toBe("edit");
  });

  it("keeps single-quoted case patterns literal", () => {
    expect(foldCommand("case x in '`mktemp`') echo match;; esac").role).toBe(
      "read",
    );
  });

  it.each([
    ["`git status`", "read"],
    ["`printf ')'`", "read"],
    ['(`git status`|"two words"', "read"],
    ["`rm x`", "edit"],
    ["$(git status)", "read"],
    ["`pnpm build`", "neutral"],
  ] as const)("scans the full case pattern %s", (pattern, role) => {
    expect(
      foldCommand("case x in " + pattern + ") echo match;; esac").role,
    ).toBe(role);
    expect(
      foldCommand("case x in\n  " + pattern + ") echo match;;\nesac").role,
    ).toBe(role);
  });

  it("tells reads, edits and the rest apart", () => {
    expect(roleOf("grep -qiE 'a|b' $f &&")).toBe("read");
    expect(roleOf("rm -f RELAUNCH-NEXT.md;")).toBe("edit");
    expect(roleOf("ls > out.txt")).toBe("edit");
    expect(roleOf("pnpm build")).toBe("neutral");
  });

  it("reads a loop's header, break and seq", () => {
    expect(roleOf("for i in $(seq 1 360); do")).toBe("read");
    expect(roleOf("break;")).toBe("read");
    expect(roleOf("for f in *.ts; do rm $f; done")).toBe("edit");
  });

  it("reads git branch as a list unless it names a branch", () => {
    expect(roleOf("git branch")).toBe("read");
    expect(roleOf("git branch &&")).toBe("read");
    expect(roleOf("git branch |")).toBe("read");
    expect(roleOf("git branch 2>/dev/null")).toBe("read");
    expect(roleOf("git branch -a 2> /dev/null | head")).toBe("read");
    expect(roleOf("git branch --show-current;")).toBe("read");
    expect(roleOf("git branch feature &&")).toBe("edit");
    expect(roleOf("git branch -D old")).toBe("edit");
  });

  it("picks a subcommand from the command's own words", () => {
    expect(roleOf("git status &&")).toBe("read");
    expect(roleOf("pnpm 2>&1 |")).toBe("neutral");
    expect(roleOf("ls src > files.txt")).toBe("edit");
  });

  it("splits commands at unquoted operators, attached or not", () => {
    expect(roleOf("git branch; head")).toBe("read");
    expect(roleOf("git branch&")).toBe("read");
    expect(roleOf("git status&")).toBe("read");
    expect(roleOf("git branch>/dev/null")).toBe("read");
    expect(roleOf("git branch <<< names")).toBe("read");
    expect(roleOf("sed -e 's/a/ && /' -i f")).toBe("edit");
    expect(roleOf("sed -n 1p f && sed -i s/a/b/ f")).toBe("edit");
    expect(roleOf("ls src | wc -l")).toBe("read");
    expect(roleOf("FOO=1 sudo -E git branch &&")).toBe("read");
    expect(roleOf("if git branch -a; then")).toBe("read");
    expect(roleOf("ls # && rm old")).toBe("read");
    expect(roleOf("env")).toBe("read");
    expect(roleOf("env | sort")).toBe("read");
  });

  it("classifies --help, standalone -h/--version, and help subcommands as reads unless redirected", () => {
    expect(roleOf("npx alto-sdk --help 2>&1")).toBe("read");
    expect(roleOf("npx alto-sdk pack --help 2>&1")).toBe("read");
    expect(roleOf("npx --yes alto-sdk -h")).toBe("read");
    expect(roleOf("npx -h")).toBe("read");
    expect(roleOf("npx --version")).toBe("read");
    expect(roleOf("git commit --help")).toBe("read");
    expect(roleOf("git --no-pager help commit")).toBe("read");
    expect(roleOf("rm --help")).toBe("read");
    expect(roleOf("rm --version")).toBe("read");
    expect(roleOf("alto-sdk -h")).toBe("read");
    expect(roleOf("npx alto-sdk -h")).toBe("read");
    expect(roleOf("node --version")).toBe("read");
    expect(roleOf("pnpm -V")).toBe("read");
    expect(roleOf("git help commit")).toBe("read");
    expect(roleOf("pnpm help")).toBe("read");
    expect(roleOf("npx alto-sdk --help > help.txt")).toBe("edit");
    expect(roleOf('git commit -m "--help"')).toBe("edit");
    expect(roleOf("git commit -m --help")).toBe("edit");
    expect(roleOf("git commit -- --help")).toBe("edit");
    expect(roleOf("chown -h user file")).toBe("edit");
    expect(roleOf("npx help")).toBe("neutral");
    expect(roleOf("psql -h prod -c 'DROP TABLE t'")).toBe("neutral");
  });

  it("reads gh, board, nomos and curl commands that only look", () => {
    for (const read of [
      "gh pr view 11385 -R assistant-ui/assistant-ui",
      "gh pr checks 11385",
      "gh run list -L 2",
      "gh api repos/o/r/pulls/1/comments --jq .",
      "gh status",
      "board show AUI-1072 --board AUI",
      "board tasks --board AUI",
      "nomos harvest list --since 1d",
      "nomos blueprints show principles",
      "nomos wiki search atif",
      "curl -s https://example.com",
      "curl -sI https://example.com",
    ])
      expect([read, roleOf(read)]).toEqual([read, "read"]);
    for (const [command, role] of [
      ["gh pr merge 1 --admin --squash", "edit"],
      ["gh pr create --title x", "edit"],
      ["gh api repos/o/r/issues -f title=x", "neutral"],
      ["gh api -X DELETE repos/o/r", "neutral"],
      ["board step add AUI-1 x", "neutral"],
      ["nomos harvest mark --id h_1 --status fixed", "neutral"],
      ["curl -X POST https://example.com", "neutral"],
      ["curl -d a=1 https://example.com", "neutral"],
      ["curl -o out.html https://example.com", "edit"],
      ["curl -XPOST https://example.com", "neutral"],
      ["curl --request=POST https://example.com", "neutral"],
      ["curl -X GET -X DELETE https://example.com", "neutral"],
      ["curl -d@body.json https://example.com", "neutral"],
      ["curl -sd '{}' https://example.com", "neutral"],
      ["curl -fsSLo out.tgz https://example.com", "edit"],
      ["curl -sO https://example.com/x.tgz", "edit"],
      ["curl -D headers.txt https://example.com", "edit"],
      ["curl -c cookies.txt https://example.com", "edit"],
      ["curl -sD - -o /dev/null https://example.com", "read"],
      ["gh api -XDELETE repos/o/r", "neutral"],
      ["gh api -X=PATCH repos/o/r", "neutral"],
      ["gh api -ftitle=x repos/o/r/issues", "neutral"],
      ["gh api -X GET repos/o/r", "read"],
      ["gh -R owner/repo pr view 1", "read"],
      ["gh -R owner/repo pr merge 1", "edit"],
      ["gh search prs foo", "read"],
      ["gh browse 123", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("reads an assignment as what its substitutions do", () => {
    for (const [command, role] of [
      ["x=1", "read"],
      ["x=1 y=2;", "read"],
      ["f=$(grep -l x . | head -1)", "read"],
      ["f=$(rm -v x)", "edit"],
      ["f=$(pnpm build)", "neutral"],
      ["export K=$(git rev-parse HEAD)", "read"],
      ["export PATH=$PATH:/x", "read"],
      ["local n=$((i + 1))", "read"],
      ["n=$(( $(wc -l < f) + 1 ))", "read"],
      ["readonly V=$(node -p 1)", "read"],
      ["declare -a xs=(a b)", "read"],
      ["typeset -i n=1", "read"],
      ["export K=$(curl -o out https://x)", "edit"],
      ["f=$(", "read"],
      ["export f=$(", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("reads commands that change nothing", () => {
    for (const read of [
      "sleep 5",
      "true",
      "false",
      ":",
      "wait",
      "sleep 2 && wait",
      "date +%s",
      "pwd",
      "env",
      "printenv HOME",
      "whoami",
      "id -u",
      "uname -a",
      "hostname",
      "which node",
      "type rm",
      "command -v rm",
      "command -V node",
    ])
      expect([read, roleOf(read)]).toEqual([read, "read"]);
    expect(roleOf(": > f")).toBe("edit");
    expect(roleOf("env FOO=1 rm x")).toBe("edit");
    expect(roleOf("command rm x")).toBe("edit");
  });

  it("reads a program given only a version or help flag", () => {
    for (const read of [
      "node -v;",
      "npm -v;",
      "pnpm -v",
      "python -V",
      "python3 --version",
      "git --version",
      "bun -v",
      "deno --version",
      "cargo -V",
      "npx -v",
      "ant -h",
      "wrangler --help",
      "rm -v",
      "npm version",
      "kubectl version",
    ])
      expect([read, roleOf(read)]).toEqual([read, "read"]);
    for (const [command, role] of [
      ["changeset version", "neutral"],
      ["npm version patch", "neutral"],
      ["pytest -v", "neutral"],
      ["python -v", "neutral"],
      ["python3 -v", "neutral"],
      ["vitest -v", "neutral"],
      ["jest -v", "neutral"],
      ["mocha -v", "neutral"],
      ["go -v", "neutral"],
      ["make -v", "neutral"],
      ["rsync -v", "neutral"],
      ["tar -v", "neutral"],
      ["pytest --version", "read"],
      ["make --version", "read"],
      ["python -V", "read"],
      ["pytest -v tests/", "neutral"],
      ["npx version", "neutral"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("reads subcommands that by convention only look, in any CLI", () => {
    for (const read of [
      "ant auth status 2>&1 | head",
      "ant models list",
      "ant beta:agents retrieve --agent-id agent_1",
      "ant auth print-credentials --access-token",
      "ant --profile work auth status",
      "gh auth status",
      "gh version",
      "vercel ls",
      "vercel whoami",
      "vercel env ls production",
      "vercel inspect my-app.vercel.app",
      "vercel logs my-app.vercel.app",
      "vercel --scope team project ls",
      "wrangler whoami",
      "wrangler deployments list",
      "wrangler tail",
      "wrangler kv key get k --binding KV",
      "wrangler r2 bucket list",
      "kubectl get pods -n web",
      "kubectl -n web get deploy",
      "kubectl describe pod x",
      "kubectl logs deploy/web",
      "kubectl config view",
      "kubectl config get-contexts",
      "kubectl auth can-i list pods",
      "gcloud config list",
      "gcloud compute instances list",
      "gcloud projects describe p",
      "gcloud config get-value project",
      "gcloud --project p logging read q",
      "gcloud info",
      "aws sts get-caller-identity",
      "aws s3 ls s3://bucket",
      "aws --profile prod --region us-east-1 ec2 describe-instances",
      "aws configure list",
      "aws lambda list-functions",
      "brew info jq",
      "brew services list",
      "pip show requests",
      "uv pip list",
      "docker ps --help",
      "docker image ls",
      "systemctl status nginx",
      "launchctl list",
    ])
      expect([read, roleOf(read)]).toEqual([read, "read"]);
    for (const command of [
      "ant messages create --model m",
      "ant apply agents",
      "ant beta:sessions delete s",
      "vercel",
      "vercel deploy --prod",
      "vercel env pull",
      "wrangler deploy",
      "wrangler r2 object get b/k",
      "kubectl apply -f x.yaml",
      "kubectl delete pod list",
      "kubectl exec -it web -- ls",
      "kubectl config set-context dev",
      "gcloud run deploy web",
      "gcloud compute ssh vm",
      "aws s3 rm s3://bucket/key",
      "aws s3api get-object --bucket b --key k out.txt",
      "aws ec2 terminate-instances --instance-ids i-1",
      "aws s3 cp a s3://b/a",
      "docker run ubuntu ls",
      "cargo run -- list",
      "uv run app list",
      "make status",
      "bash deploy.sh status",
      "./deploy.sh status",
      "deploy.sh status",
      "ssh host ls",
      "xargs ls",
      "gh workflow run ci list",
      "mytool sync now list",
      "mytool",
    ])
      expect([command, roleOf(command)]).toEqual([command, "neutral"]);
  });

  it("reads system tools by their subcommand and flags", () => {
    const families: Record<string, { reads: string[]; others: string[] }> = {
      ipconfig: {
        reads: [
          "ipconfig getifaddr en0",
          "ipconfig getoption en0 router",
          "ipconfig getpacket en0",
          "ipconfig getsummary en0",
          "ipconfig ifcount",
        ],
        others: ["ipconfig set en0 DHCP", "ipconfig waitall"],
      },
      tailscale: {
        reads: [
          "tailscale status --json",
          "tailscale ip -4",
          "tailscale version",
          "tailscale whois 100.64.0.1",
          "tailscale netcheck",
          "tailscale ping mini",
          "tailscale serve status",
          "tailscale funnel status",
          "tailscale dns status",
          "tailscale exit-node list",
          "tailscale --socket /tmp/ts.sock status",
        ],
        others: [
          "tailscale up",
          "tailscale serve --bg 3000",
          "tailscale serve reset",
          "tailscale funnel 443 on",
          "tailscale set --exit-node=status",
          "tailscale cert mini.ts.net",
        ],
      },
      hostname: {
        reads: ["hostname", "hostname -s", "hostname -f"],
        others: ["hostname mini", "hostname -F /etc/hostname"],
      },
      scutil: {
        reads: [
          "scutil --get ComputerName",
          "scutil --dns",
          "scutil --proxy",
          "scutil -r github.com",
          "scutil --nc list",
        ],
        others: [
          "scutil --set HostName mini",
          "scutil --nc start VPN",
          "scutil",
        ],
      },
      networksetup: {
        reads: [
          "networksetup -getinfo Wi-Fi",
          "networksetup -getdnsservers Wi-Fi",
          "networksetup -listallnetworkservices",
          "networksetup -listallhardwareports",
        ],
        others: [
          "networksetup -setdnsservers Wi-Fi 1.1.1.1",
          "networksetup -setairportpower en0 off",
        ],
      },
      ifconfig: {
        reads: ["ifconfig", "ifconfig -a", "ifconfig en0", "ifconfig -l"],
        others: [
          "ifconfig en0 down",
          "ifconfig en0 inet 10.0.0.2 netmask 255.0.0.0",
        ],
      },
      sysctl: {
        reads: [
          "sw_vers",
          "uname -a",
          "sysctl -n hw.ncpu",
          "sysctl -a",
          "sysctl kern.ostype",
        ],
        others: [
          "sysctl -w kern.maxfiles=1",
          "sysctl kern.maxfiles=1",
          "sysctl -p",
        ],
      },
      processes: {
        reads: [
          "lsof -i :3000",
          "netstat -an",
          "ps aux",
          "pgrep -f node",
          "top -l 1",
          "vm_stat",
          "df -h",
          "du -sh .",
          "uptime",
          "whoami",
          "id -u",
          "groups",
        ],
        others: ["top"],
      },
      network: {
        reads: [
          "arp -a",
          "route get default",
          "route -n get 1.1.1.1",
          "nslookup example.com",
          "dig +short example.com",
          "host example.com",
          "ping -c 3 example.com",
          "ping -qc1 example.com",
          "traceroute example.com",
        ],
        others: [
          "arp -d 10.0.0.1",
          "arp -s 10.0.0.1 aa:bb:cc:dd:ee:ff",
          "route add default 10.0.0.1",
          "route -n delete default",
          "route -f",
          "route -n -f",
          "route -nf",
          "ping example.com",
        ],
      },
      launchctl: {
        reads: [
          "launchctl list",
          "launchctl print gui/501/com.x",
          "launchctl blame gui/501/com.x",
          "launchctl print-disabled gui/501",
        ],
        others: [
          "launchctl kickstart -k gui/501/com.x",
          "launchctl bootout gui/501/com.x",
          "launchctl setenv KEY print",
          "launchctl load ~/Library/LaunchAgents/list.plist",
        ],
      },
      defaults: {
        reads: [
          "defaults read com.apple.dock",
          "defaults -currentHost read com.apple.dock",
          "defaults read-type com.apple.dock tilesize",
          "defaults domains",
          "defaults find autohide",
        ],
        others: [
          "defaults write com.apple.dock autohide -bool true",
          "defaults delete com.apple.dock",
          "defaults import com.apple.dock read.plist",
        ],
      },
      security: {
        reads: [
          "security find-generic-password -s svc -w",
          "security find-identity -v -p codesigning",
          "security find-certificate -a -p",
          "security list-keychains",
          "security dump-keychain",
        ],
        others: [
          "security delete-generic-password -s svc",
          "security add-generic-password -s svc -w x",
          "security list-keychains -s login.keychain",
          "security unlock-keychain",
        ],
      },
      macos: {
        reads: [
          "pmset -g",
          "pmset -g batt",
          "system_profiler SPHardwareDataType",
          "diskutil list",
          "diskutil info disk0",
          "diskutil apfs list",
          "mdfind -name foo",
          "mdls file.pdf",
          "codesign -dv App.app",
          "codesign -dvvv --entitlements - App.app",
          "codesign --verify --deep --strict App.app",
          "spctl -a -vv App.app",
          "spctl --assess --type execute App.app",
          "pkgutil --pkgs",
          "pkgutil --files com.x.pkg",
          "pkgutil --pkg-info com.x.pkg",
        ],
        others: [
          "pmset -a sleep 0",
          "diskutil eraseDisk APFS x disk2",
          "diskutil eraseVolume JHFS+ list disk2",
          "codesign -s - App.app",
          "codesign --force --sign Dev App.app",
          "codesign -d --entitlements ent.plist App.app",
          "spctl --master-disable",
          "spctl --add --label x App.app",
          "pkgutil --forget com.x.pkg",
          "pkgutil --expand x.pkg out",
        ],
      },
      packages: {
        reads: [
          "brew list",
          "brew info node",
          "brew outdated",
          "brew --prefix",
          "brew --prefix node",
          "brew config",
          "brew doctor",
          "npm view react version",
          "npm ls",
          "npm outdated",
          "npm whoami",
          "npm config get registry",
          "pnpm ls --depth 0",
          "pnpm why react",
          "pnpm outdated",
        ],
        others: [
          "brew upgrade",
          "brew cleanup",
          "npm config set registry x",
          "pnpm config delete x",
        ],
      },
      clouds: {
        reads: [
          "docker ps -a",
          "docker images",
          "docker inspect -f '{{.State}}' web",
          "docker logs -f web",
          "docker --context prod ps",
          "docker compose -f a.yml ps",
          "docker container ls",
          "kubectl get pods",
          "kubectl describe pod web",
          "kubectl logs web",
          "kubectl top pods",
          "aws ec2 describe-instances",
          "aws s3api list-buckets",
          "aws ssm get-parameter --name x",
          "gcloud compute instances list",
          "gcloud run services describe web",
          "gcloud run services list --project p",
          "gcloud deploy releases list",
        ],
        others: [
          "docker run ubuntu ps",
          "docker rmi images",
          "docker compose up",
          "kubectl delete pod web",
          "gcloud run deploy web",
          "gcloud run deploy web --image list",
          "gcloud run jobs execute nightly",
        ],
      },
    };
    for (const [family, { reads, others }] of Object.entries(families)) {
      for (const read of reads)
        expect([family, read, roleOf(read)]).toEqual([family, read, "read"]);
      for (const other of others)
        expect([family, other, roleOf(other)]).not.toEqual([
          family,
          other,
          "read",
        ]);
    }
  });

  it("reads a lookup that ends in || true", () => {
    expect(roleOf("ipconfig getifaddr en0 2>/dev/null || true")).toBe("read");
    const folded = foldCommand("ipconfig getifaddr en0 2>/dev/null || true");
    expect(folded.role).toBe("read");
    expect(folded.commands.map((command) => command.role)).toEqual([
      "read",
      "read",
    ]);
    expect(roleOf("tailscale up 2>/dev/null || true")).toBe("neutral");
  });

  it("reads the commands inside $( ) and ( ) groups", () => {
    expect(roleOf('k=$(board add "Fix it" --board AUI 2>&1 |')).toBe("neutral");
    expect(roleOf('k=$(grep -oE "AUI-[0-9]+" f | head -1)')).toBe("read");
    expect(roleOf("(cd x && ls)")).toBe("read");
    expect(roleOf("head -1);")).toBe("read");
    expect(roleOf("x=$(rm -rf build)")).toBe("edit");
    expect(roleOf("echo $((1 + 2))")).toBe("read");
    expect(roleOf('echo "$(ls)"')).toBe("read");
    expect(roleOf("git commit -m --help")).toBe("edit");
    for (const [command, role] of [
      ["find $(printf .) -delete", "edit"],
      ["git branch $(echo feature)", "edit"],
      ["echo $(ls) result", "read"],
      ['echo "$(rm -rf x)"', "edit"],
      ["[[ -f a && ( -f b || -f c ) ]] && ls", "read"],
      ["[[ x =~ (rm) ]]", "read"],
      ["files=(rm mv) && echo ok", "read"],
      ["echo $(( ((1)) + (rm) ))", "read"],
      ["cd $(git rev-parse --show-toplevel | head -1)", "read"],
      ["make) &&", "neutral"],
      ["[[ -n $(rm -rf x) ]]", "edit"],
      ["[[ -n $(ls) && -f a ]]", "read"],
      ["files=($(rm -rf x))", "edit"],
      ["files=(a b) && ls", "read"],
      ['[[ "it\'s $(rm -rf x)" ]]', "edit"],
      ["echo $(( $(rm -rf x) + 1 ))", "edit"],
      ["[[ '$(rm -rf x)' == literal ]]", "read"],
      ["cat <(rm -rf x)", "edit"],
      ["diff <(sort a) <(sort b)", "read"],
      ["echo `rm -rf x`", "edit"],
      ['echo "`rm -rf x`"', "edit"],
      ["echo '`rm -rf x`'", "read"],
      ["echo \\`rm -rf x\\`", "read"],
      ["x=`grep -l x .`", "read"],
      ["x=`rm -rf x`", "edit"],
      ["`rm -rf x`", "edit"],
      ["echo `ls`", "read"],
      ["echo `pnpm build`", "neutral"],
      ["echo ``", "read"],
      ["echo `rm -rf x", "edit"],
      ['echo "a \\`rm -rf x\\` b"', "read"],
      ["echo `echo \\`rm -rf x\\``", "edit"],
      ["[[ -n `rm -rf x` ]]", "edit"],
      ["[[ -n `printf ]]` ]] && ls", "read"],
      ["files=(`rm -rf x`)", "edit"],
      ["echo $(( `rm -rf x` + 1 ))", "edit"],
      ["cat <(`rm -rf x`)", "edit"],
      ["echo $(`rm -rf x; printf )`)", "edit"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("leaves a line nested past reading as plain text instead of throwing", () => {
    const deep = (n: number) =>
      "echo " + "$(".repeat(n) + "rm x" + ")".repeat(n);
    expect(roleOf(deep(20))).toBe("edit");
    const nested = (n: number): string =>
      n === 0
        ? "rm x"
        : `echo \`${nested(n - 1).replace(/([`$\\])/g, "\\$1")}\``;
    // Each backtick level escapes the one inside, so depth grows only
    // logarithmically with the line's length.
    expect(roleOf(nested(6))).toBe("edit");
    expect(roleOf(deep(20000))).toBe("neutral");
    for (const open of ["(", "$(", "<(", "[[ $("])
      expect(() => roleOf(open.repeat(3500))).not.toThrow();
    expect(roleOf("(".repeat(20000) + "ls" + ")".repeat(20000))).toBe(
      "neutral",
    );
  });

  it("ends a [[ ]] test at its own ]], not one inside quotes", () => {
    expect(roleOf('[[ "a]]b" == x ]] && rm -rf y')).toBe("edit");
    expect(roleOf("[[ 'a]]' == x ]] && ls")).toBe("read");
    expect(roleOf("[[ $'a\\']]' == x ]] && rm -rf y")).toBe("edit");
    expect(roleOf("[[ 'a\\' == x ]] && ls")).toBe("read");
    expect(roleOf(`[[ "$(printf '%s' "it's")" == x ]] && rm x`)).toBe("edit");
    expect(roleOf("[[ $(echo ']]') == x ]] && rm x")).toBe("edit");
  });

  it("reads package managers' and awk's subcommands for what they do", () => {
    for (const [command, role] of [
      ["pnpm view react", "read"],
      ["pnpm exec tsc", "neutral"],
      ["pip install x", "edit"],
      ["pip list", "read"],
      ["git frobnicate", "neutral"],
      ["gh --repo=o/r pr view 1 -- x", "read"],
      ["gh pr", "neutral"],
      [`awk '{print}' f`, "read"],
      [`awk '{system("rm x")}' f`, "neutral"],
      ["sort -o out f", "edit"],
      ["npx -y", "neutral"],
      ["npx --yes ./bin/thing --help", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("judges the command a wrapper runs, past options that take a value", () => {
    for (const [command, role] of [
      ["sudo -u www rm f", "edit"],
      ["sudo -u www ls", "read"],
      ["sudo -- rm f", "edit"],
      ["env -u FOO rm f", "edit"],
      ["env -i ls", "read"],
      ["timeout -s KILL 5 rm f", "edit"],
      ["timeout 5 ls", "read"],
      ["stdbuf -oL rm f", "edit"],
      ["setsid rm f", "edit"],
      ["ionice -c 3 rm f", "edit"],
      ["chrt -f 10 rm f", "edit"],
      ["taskset -c 0 ls", "read"],
      ["taskset 0x1 rm f", "edit"],
      ["taskset ff rm f", "edit"],
      ["time -o timing.log ls", "edit"],
      ["time ls", "read"],
      ["command time -o t.log ls", "edit"],
      ["time --output=t.log ls", "edit"],
      ["time --output=- ls", "edit"],
      ["time -o- ls", "edit"],
      ["time -o - ls", "edit"],
      ["time --output - ls", "edit"],
      ["time --format=%e ls", "read"],
      ["time -f %e -o t.log ls", "edit"],
      ["time -fo ls", "read"],
      ["time -fp -o t.log ls", "edit"],
      ["time -- ls", "read"],
      ["env -S 'touch made'", "edit"],
      ["env -S'rm file'", "edit"],
      ["env -S 'time -o result ls'", "edit"],
      ["env -iS'rm f'", "edit"],
      ["/usr/bin/env -S 'rm f'", "edit"],
      [`env -S 'env -S "rm f"'`, "edit"],
      ["env -S 'ls -la'", "read"],
      ["env --split-string='rm f'", "edit"],
      ["env -iS 'rm f'", "edit"],
      ["env -u FOO -S 'rm f'", "edit"],
      ["env --unset FOO -S 'ls'", "read"],
      ["env --unset=FOO -S 'rm f'", "edit"],
      ["env -uFOO -S 'rm f'", "edit"],
      ["env -S 'rsync --exclude \"--dry-run pattern\" src dst'", "edit"],
      ["env -S 'sh -c \"echo changed > out\"'", "edit"],
      ["env -S ''", "read"],
      ["exec -a name ls", "read"],
      ["sudo --user www rm f", "edit"],
      ["sudo --user=www ls", "read"],
      ["env --unset FOO ls", "read"],
      ["timeout --signal KILL 5 rm f", "edit"],
      ["sudo -v", "read"],
      ["env -i", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("does not throw on inherited-property command names", () => {
    expect(() => roleOf("constructor --help")).not.toThrow();
    expect(() => roleOf("toString rm f")).not.toThrow();
    expect(() => roleOf("git constructor")).not.toThrow();
    expect(() => roleOf("constructor exec ls")).not.toThrow();
  });

  it("edits with the file-writing forms of looking commands", () => {
    for (const [command, role] of [
      [`awk -i inplace '{print}' f`, "edit"],
      [`awk -i lib.awk '{print}' f`, "read"],
      [`awk --include inplace '{print}' f`, "edit"],
      ["uniq in.txt out.txt", "edit"],
      ["uniq input -", "read"],
      ["sort -- -output", "read"],
      ["sort -ro out in", "edit"],
      ["shuf -eo out abc", "edit"],
      ["sort -t o file", "read"],
      ["shuf -- -output", "read"],
      ["rsync src -- --dry-run", "edit"],
      ["rsync --exclude -n src dst", "edit"],
      ["wget -- -O-", "edit"],
      ["wget --input-file=urls.txt --output-document=-", "read"],
      ["wget -i urls -O - --output-file=log", "edit"],
      ["ruff format -- --diff", "edit"],
      ["black -- --check", "edit"],
      ["prettier -- --write", "read"],
      ["eslint -- --fix", "read"],
      ["uniq -c in.txt", "read"],
      ["uniq -f 2 in.txt", "read"],
      ["shuf -o out.txt in.txt", "edit"],
      ["shuf in.txt", "read"],
      ["wget https://example.com/f.zip", "edit"],
      ["wget -O - https://example.com/f.zip", "read"],
      ["wget --spider https://example.com/f.zip", "read"],
      ["wget --spider -o spider.log https://example.com", "edit"],
      ["wget --spider -o - https://example.com", "read"],
      ["wget --spider --output-file=spider.log https://example.com", "edit"],
      ["wget --spider -aspider.log https://example.com", "edit"],
      ["wget --spider --save-cookies=jar.txt https://example.com", "edit"],
      ["wget -O - --save-cookies jar.txt https://example.com", "edit"],
      ["wget --input-file=urls.txt", "edit"],
      ["wget --input-file urls.txt", "edit"],
      ["wget -i urls.txt", "edit"],
      ["wget -iurls.txt", "edit"],
      ["wget --spider --input-file=urls.txt", "read"],
      ["wget -O - --input-file=urls.txt", "read"],
      ["wget --input-file=-", "edit"],
      ["tar -cf out.tar dir", "edit"],
      ["tar -cf out.tar -- --diff", "edit"],
      ["tar -cf -test file", "edit"],
      ["tar cf -test file", "edit"],
      ["tar -cf- dir", "read"],
      ["tar -x -C -test -f in.tar", "edit"],
      ["tar -cf - dir", "read"],
      ["tar -tf in.tar", "read"],
      ["tar xf in.tar", "edit"],
      ["tar -xOf a.tar", "read"],
      ["tar --extract --to-stdout -f a.tar", "read"],
      ["tar -df a.tar", "read"],
      ["tar --diff -f a.tar", "read"],
      ["tar --compare -f a.tar", "read"],
      ["unzip in.zip", "edit"],
      ["unzip -l in.zip", "read"],
      ["unzip -p in.zip f", "read"],
      ["unzip -Z1 in.zip", "read"],
      ["unzip -Z in.zip", "read"],
      ["unzip -d -Zfoo in.zip", "edit"],
      ["zip -r out.zip dir", "edit"],
      ["zip - -r dir", "read"],
      ["zip -sf out.zip src/", "read"],
      ["zip -T out.zip -- -sf", "edit"],
      ["zip -sf -n -n -lf log out.zip file", "edit"],
      ["unzip -P -Z1 a.zip", "edit"],
      ["zip -su out.zip src/", "read"],
      ["zip --show-files out.zip src/", "read"],
      ["zip -lf zip.log -sf out.zip src/", "edit"],
      ["zip -sf -n -last out.zip src/", "read"],
      ["7z a out.7z dir", "edit"],
      ["7z l out.7z", "read"],
      ["rsync -av src/ dst/", "edit"],
      ["rsync -avn src/ dst/", "read"],
      ["rsync --dry-run --log-file=run.log src/ dst/", "edit"],
      ["rsync --dry-run --log-file run.log src/ dst/", "edit"],
      ["rsync host:/path/", "read"],
      ["split -l 100 big.txt part-", "edit"],
      ["split big.txt -", "edit"],
      ["split -n 1/2 big.txt", "read"],
      ["split -n l/1/2 big.txt", "read"],
      ["split -n 2 big.txt", "edit"],
      ["split --number=1/2 big.txt", "read"],
      ["split -n1/2 big.txt", "read"],
      ["split --number 2 big.txt", "edit"],
      ["ar rcs lib.a f.o", "edit"],
      ["ar t lib.a", "read"],
      ["ar -t lib.a", "read"],
      ["ar m lib.a f.o", "edit"],
      ["ar -rcs lib.a f.o", "edit"],
      ["ar -", "neutral"],
      ["gpg -c f", "edit"],
      ["gpg --dry-run --symmetric input", "read"],
      ["gpg --symmetric --output - input", "read"],
      ["gpg --sign -o- input", "read"],
      ["gpg --output - --import input", "edit"],
      ["gpg -n --import input", "read"],
      ["gpg -d f.gpg", "read"],
      ["gpg --list-keys", "read"],
      ["openssl enc -in f -out g", "edit"],
      ["openssl dgst f", "read"],
      ["openssl dgst -out - f", "read"],
      ["openssl dgst -out=- f", "read"],
      ["openssl dgst -out digest.txt f", "edit"],
      ["openssl dgst -out=digest.txt f", "edit"],
      ["openssl req -keyout key.pem -out -", "edit"],
      ["xattr -w com.apple.quarantine 0081 f", "edit"],
      ["xattr -l f", "read"],
      ["crontab -r", "edit"],
      ["crontab -l", "read"],
      ["defaults write com.apple.dock autohide -bool true", "edit"],
      ["defaults read com.apple.dock", "read"],
      ["plutil -replace key -string val f.plist", "edit"],
      ["plutil -lint f.plist", "read"],
      ["mkfifo pipe1", "edit"],
      ["mktemp", "edit"],
      ["uniq -- in.txt out.txt", "edit"],
      ["wget", "neutral"],
      ["tar --create --file=out.tar dir", "edit"],
      ["tar --list --file in.tar", "read"],
      ["tar --extract -f in.tar", "edit"],
      ["tar --append -f out.tar f", "edit"],
      ["tar --delete -f archive.tar member", "edit"],
      ["tar --concatenate -f archive.tar other.tar", "edit"],
      ["tar --update -f out.tar f", "edit"],
      ["tar -f out.tar -c dir", "edit"],
      ["tar -cfout dir", "edit"],
      ["zip -T out.zip", "read"],
      ["zip -T out.zip new.txt", "edit"],
      ["zip -rT out.zip dir", "edit"],
      ["mktemp -u", "read"],
      ["mktemp -- -uXXXXXX", "edit"],
      ["mktemp -p -u fileXXXX", "edit"],
      ["split big.txt -- -n1/2", "edit"],
      ["rustfmt -- --check file.rs", "edit"],
      ["stylua -- --check file.lua", "edit"],
      ["gofmt -- -w", "read"],
      ["shfmt -- -w", "read"],
      ["git clean -fen", "edit"],
      ["git clean -fne ignored", "read"],
      ["git format-patch -- --stdout", "edit"],
      ["base64 -- -o", "read"],
      ["xattr -- -w", "neutral"],
      ["mktemp --dry-run", "read"],
      ["mktemp -du", "read"],
      ["mktemp -tu", "edit"],
      ["gpg --generate-key", "edit"],
      ["gpg --full-generate-key", "edit"],
      ["gpg --receive-keys ABC123", "edit"],
      ["gpg --refresh-keys", "edit"],
      ["gpg --export-ownertrust", "read"],
      ["7z b", "neutral"],
      ["rsync --daemon", "neutral"],
      ["rsync --daemon --log-file=daemon.log", "edit"],
      ["openssl rand -writerand seed 16", "edit"],
      ["openssl rand -- -writerand seed", "read"],
      ["rsync --list-only src/ dest/", "read"],
      ["rsync src/ -- --list-only", "edit"],
      ["rsync --exclude --list-only src/ dst/", "edit"],
      ["rsync --list-only --log-file=run.log src/ dest/", "edit"],
      ["rsync -n src/ -- --log-file=x", "read"],
      ["ar", "neutral"],
      ["gpg --encrypt f", "edit"],
      ["gpg --verify sig f", "read"],
      ["gpg --batch f", "neutral"],
      ["gpg -o out -d f.gpg", "edit"],
      ["gpg -oout --export", "edit"],
      ["gpg -oout.asc --export", "edit"],
      ["gpg --quick-add-uid", "edit"],
      ["gpg --quick-set-primary-uid", "edit"],
      ["gpg --quick-set-expire", "edit"],
      ["gpg --quick-lsign-key", "edit"],
      ["gpg --quick-revoke-uid", "edit"],
      ["gpg --quick-add-key", "edit"],
      ["gpg -d -- --quick-add-key", "read"],
      ["gpg -o - -d f.gpg", "read"],
      ["xattr -r f", "neutral"],
      ["defaults export com.apple.dock out.plist", "edit"],
      ["defaults export com.apple.dock -", "read"],
      ["defaults frobnicate", "neutral"],
      ["plutil -convert json f.plist", "edit"],
      ["plutil -create xml1 -o -", "read"],
      ["plutil -convert json -o out.json f.plist", "edit"],
      ["plutil -convert json -o - f.plist", "read"],
      ["plutil -convert json -oout.json f.plist", "edit"],
      ["plutil -convert json -o- f.plist", "read"],
      ["plutil -extract key json f.plist", "read"],
      ["plutil -extract key json -o out.json f.plist", "edit"],
      ["plutil frobnicate", "neutral"],
      ["plutil -create xml1 out.plist", "edit"],
      ["plutil -create xml1 -", "read"],
      ["gpg --quick-generate-key", "edit"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("reads formatters until a flag tells them to write", () => {
    for (const [command, role] of [
      ["eslint src", "read"],
      ["eslint --fix src", "edit"],
      ["eslint --fix-dry-run src", "read"],
      ["eslint --fix-dry-run --output-file report.json src", "edit"],
      ["prettier --check src", "read"],
      ["prettier --write src", "edit"],
      ["biome check src", "read"],
      ["biome check --write src", "edit"],
      ["ruff check src", "read"],
      ["ruff check --fix src", "edit"],
      ["ruff check --fix-only f.py", "edit"],
      ["ruff check --add-noqa f.py", "edit"],
      ["ruff check --unsafe-fixes f.py", "read"],
      ["ruff check --output-file report.json src", "edit"],
      ["ruff check --fix --diff src", "read"],
      ["ruff check --diff --output-file report.json src", "edit"],
      ["ruff --config ruff.toml format .", "edit"],
      ["ruff --config=ruff.toml format .", "edit"],
      ["ruff --cache-dir /tmp/c check src", "read"],
      ["ruff clean", "edit"],
      ["ruff format src", "edit"],
      ["ruff format --check src", "read"],
      ["black src", "edit"],
      ["black --check src", "read"],
      ["black -c 'x=1'", "read"],
      ["black f.py -", "edit"],
      ["black -", "read"],
      ["black --code 'x=1' f.py", "edit"],
      ["black --code='x=1'", "read"],
      ["black -l 88 f.py", "edit"],
      ["gofmt -l .", "read"],
      ["gofmt -w f.go", "edit"],
      ["rustfmt f.rs", "edit"],
      ["rustfmt --check f.rs", "read"],
      ["rustfmt --emit=stdout f.rs", "read"],
      ["rustfmt --emit stdout f.rs", "read"],
      ["biome migrate", "edit"],
      ["biome frobnicate", "neutral"],
      ["ruff --fix src", "edit"],
      ["ruff src", "read"],
      ["ruff rule E501", "neutral"],
      ["dprint fmt", "edit"],
      ["dprint check", "read"],
      ["dprint frobnicate", "neutral"],
      ["stylua f.lua", "edit"],
      ["stylua --check f.lua", "read"],
      ["date -s '2026-01-01'", "neutral"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });
});

describe("rolesIn", () => {
  it("quiets a loop whose every command reads, its done included", () => {
    const lines = fold(
      'for i in $(seq 1 360); do grep -qiE "logged in|error" $f && break; sleep 5; done; tail -3 $f;',
    ).split("\n");
    const commands = placed(lines);
    const { roles, quiet } = rolesIn(lines, commands);
    expect(roles.every((role) => role === "read")).toBe(true);
    expect(lines[4]).toBe("done;");
    expect(quiet.get(4)).toBe(0);
  });

  it("keeps a loop's structure when one of its commands writes", () => {
    const lines = fold("for f in *.ts; do cat $f; rm $f; done").split("\n");
    expect(rolesIn(lines, placed(lines)).quiet.size).toBe(0);
  });

  it("quiets an if and a group that only read", () => {
    const lines = fold("if [ -f x ]; then cat x; else ls; fi").split("\n");
    expect([...rolesIn(lines, placed(lines)).quiet.keys()]).toEqual([2, 4]);
    const group = fold("( cd ~/a && ls -la; ) ; pnpm build").split("\n");
    const { quiet } = rolesIn(group, placed(group));
    expect(group[quiet.keys().next().value!]!.trim()).toMatch(/^\)/);
  });

  it("keeps a cd that a write runs after, and reads one only reads follow", () => {
    const lines = fold(
      "cd ~/.nomos/coordinator; rm -f RELAUNCH-NEXT.md;",
    ).split("\n");
    expect(rolesIn(lines, placed(lines)).roles).toEqual(["neutral", "edit"]);
    const reads = fold("cd ~/a && ls; cat b").split("\n");
    expect(rolesIn(reads, placed(reads)).roles).toEqual([
      "read",
      "read",
      "read",
    ]);
  });

  it("ends a cd's reach at the end of its subshell", () => {
    const lines = fold("( cd ~/a && ls ); rm x").split("\n");
    const { roles } = rolesIn(lines, placed(lines));
    expect(roles[0]).toBe("read");
    expect(roles.at(-1)).toBe("edit");
    const inside = fold("( cd ~/a && pnpm build )").split("\n");
    expect(rolesIn(inside, placed(inside)).roles[0]).toBe("neutral");
  });
});

describe("stream filters", () => {
  it("reads a filter in a pipeline unless it writes a file", () => {
    expect(
      roleOf(
        'gh api repos/assistant-ui/alto/contents/.github/workflows/npm-publish.yml --jq .content | base64 -d | grep -nE "environment|id-token" | head',
      ),
    ).toBe("read");
    expect(roleOf("base64 -i in.bin -o out.txt")).toBe("edit");
    expect(roleOf("gunzip -c logs.gz | tail -5")).toBe("read");
    expect(roleOf("gunzip logs.gz")).toBe("edit");
    expect(roleOf("gzip -t logs.gz")).toBe("read");
    expect(roleOf("gzip -l logs.gz")).toBe("read");
    expect(roleOf("gzip --test logs.gz")).toBe("read");
    expect(roleOf("xz -t logs.xz")).toBe("read");
    expect(roleOf("xz -l logs.xz")).toBe("read");
    expect(roleOf("xz --list logs.xz")).toBe("read");
    expect(roleOf("gzip logs")).toBe("edit");
    expect(roleOf("gzip -- -myfile")).toBe("edit");
    expect(roleOf("gzip -c logs")).toBe("read");
    expect(roleOf("gzip -- -c normal.txt")).toBe("edit");
    expect(roleOf("gzip -S -c logs")).toBe("edit");
    expect(roleOf("xz -- --list")).toBe("edit");
    expect(roleOf("xz logs")).toBe("edit");
    expect(roleOf("gzip -- -test normal.txt")).toBe("edit");
    expect(roleOf("zcat a.gz | fold -w 80 | sha1sum")).toBe("read");
    expect(roleOf("timeout 5 tail -f log")).toBe("read");
    expect(roleOf("timeout 120 rm -rf x")).toBe("edit");
  });
});

describe("package runners", () => {
  it("judges the program a runner runs, past its options, a version and env assignments", () => {
    for (const command of [
      "CLOUDFLARE_ACCOUNT_ID=abc npx --no-install wrangler deployments list --name alto-sandbox 2>&1 | tail -4",
      "npx --yes wrangler@4 deployments list --name $w",
      "npx -y -p wrangler wrangler versions list",
      "pnpm exec wrangler whoami",
      "pnpm dlx wrangler versions view 1",
      "yarn dlx wrangler tail sandbox",
      "bunx wrangler kv key list --namespace-id x",
      "bun x wrangler deployments status",
      "npm exec -- wrangler kv key get k --namespace-id x",
    ])
      expect([command, roleOf(command)]).toEqual([command, "read"]);
    expect(roleOf("npx --yes wrangler@4 deploy")).toBe("neutral");
    expect(roleOf("pnpm exec rm -rf dist")).toBe("edit");
    // A write left as it was, d1 included.
    expect(roleOf("wrangler d1 execute db --command 'SELECT 1'")).toBe(
      "neutral",
    );
  });
});

describe("git", () => {
  it("judges the subcommand past git's own options and their values", () => {
    for (const [command, role] of [
      [
        'git -C ~/code/alto grep -nE "ed25519|sign" apps/mint/ workers/cloud/mint*',
        "read",
      ],
      ["git -C ~/x status", "read"],
      ["git -c core.pager=cat log -1", "read"],
      ["git --git-dir .git --work-tree . diff", "read"],
      ["git --namespace ns for-each-ref", "read"],
      ["git --config-env user.name=E status", "read"],
      ["git -P --no-optional-locks -C ~/x log", "read"],
      ["git --exec-path -C ~/x show", "read"],
      ["git -C ~/x commit -m x", "edit"],
      ["git -c user.name=x commit -m y", "edit"],
      ["git --exec-path", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("reads git's subcommands that only look", () => {
    for (const command of [
      "git grep -n x a/",
      "git ls-remote origin",
      "git rev-list --count HEAD",
      "git show-ref --heads",
      "git merge-base HEAD origin/main",
      "git name-rev HEAD",
      "git count-objects -v",
      "git var GIT_EDITOR",
      "git check-attr -a f",
      "git cherry -v origin/main",
      "git range-diff a...b",
      "git whatchanged -1",
      "git verify-commit HEAD",
      "git verify-tag v1",
      "git fsck --no-dangling",
      "git diff-tree --name-only -r HEAD",
      "git stash list",
      "git stash show -p stash@{0}",
      "git branch --contains abc123",
      "git branch --merged main",
      "git tag",
      "git tag -l 'v1*'",
      "git tag --points-at HEAD",
      "git tag -n5 --sort=-v:refname",
      "git tag --contains abc123",
      "git tag -v v1",
      "git config --get user.name",
      "git config --global --list",
      "git config -l --show-origin",
      "git config user.email",
      "git config get user.email",
      "git config --file .gitmodules --get-regexp path",
      "git worktree list",
      "git submodule",
      "git submodule status",
      "git notes",
      "git notes show HEAD",
      "git notes --ref review list",
    ])
      expect([command, roleOf(command)]).toEqual([command, "read"]);
  });

  it("edits with the writing forms of git's looking subcommands", () => {
    for (const command of [
      "git diff --output=out.patch",
      "git log -p --output out.txt",
      "git reflog expire --expire=now --all",
      "git reflog delete HEAD@{1}",
      "git remote add up https://x",
      "git remote set-url origin https://x",
      "git branch --sort -committerdate new-branch",
      "git config user.email a@b",
      "git config --unset user.email",
      "git config set user.email a@b",
      "git worktree add ../x",
      "git worktree remove ../x",
      "git submodule update --init",
      "git notes add -m x",
      "git fsck --lost-found",
      "git archive -o out.tar HEAD",
      "git bundle create out.bundle HEAD",
      "git gc",
      "git prune",
      "git fetch -n",
      "git bisect start",
      "git sparse-checkout set src",
      "git format-patch -1",
      "git update-ref refs/heads/x HEAD",
    ])
      expect([command, roleOf(command)]).toEqual([command, "edit"]);
  });

  it("reads dry runs and the looking forms of archive, bundle and bisect", () => {
    for (const command of [
      "git clean -n",
      "git clean --dry-run -d",
      "git push --dry-run",
      "git fetch --dry-run",
      "git prune -n",
      "git prune --dry-run",
      "git archive --format=tar HEAD",
      "git bundle list-heads out.bundle",
      "git bisect log",
      "git sparse-checkout list",
      "git format-patch -1 --stdout",
      "git verify-pack -v pack.idx",
    ])
      expect([command, roleOf(command)]).toEqual([command, "read"]);
  });

  it("edits with a short delete, move, copy or upstream flag in a branch cluster", () => {
    for (const [command, role] of [
      ["git branch -rd origin/x", "edit"],
      ["git branch -aD x", "edit"],
      ["git branch -rm a b", "edit"],
      ["git branch -ra", "read"],
      ["git branch -vv", "read"],
      ["git branch -ra --contains abc", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("leaves neutral a setting that runs a program or can't be seen", () => {
    for (const [command, role] of [
      ['git -c "$X" log', "neutral"],
      ["git -c core.pager=$P log", "neutral"],
      ["git -c core.pager='rm -rf x' log", "neutral"],
      ["git -c alias.st=!rm status", "neutral"],
      ["git -c diff.x.textconv=sh diff", "neutral"],
      ["git --config-env core.pager=PAGER log", "neutral"],
      ["git -c core.pager=less log", "read"],
      ["git -c pager.log=cat log", "read"],
      ["git -c color.ui=never status", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("skips an option's value that looks like a flag", () => {
    for (const [command, role] of [
      ["git branch --sort -committerdate", "read"],
      ["git branch --sort=-committerdate", "read"],
      ["git branch --format '%(refname) -d'", "read"],
      ["git branch --format -d", "read"],
      ["git branch -d x", "edit"],
      ["git tag --sort -version:refname", "read"],
      ["git tag -l --sort=-version:refname", "read"],
      ["git config --default -e --get core.editor", "read"],
      ["git log --grep --output", "read"],
      ["git log --grep=--output", "read"],
      ["git log --output out.txt", "edit"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("judges a quoted word as the unquoted one", () => {
    for (const [command, role] of [
      ["git -c 'core.pager=sh -c x' log", "neutral"],
      ["git -c core.pager='sh -c x' log", "neutral"],
      ['git -c "core.pager=sh -c x" log', "neutral"],
      ["git -c 'core.pager=cat' log", "read"],
      ["git -c core.pager='less -R' log", "read"],
      ["git --config-env 'core.pager=P' log", "neutral"],
      ["git -C '~/my repo' grep x", "read"],
      ["git '-C' ~/x status", "read"],
      ["git branch '-d' x", "edit"],
      ['git branch "-rd" origin/x', "edit"],
      ["git diff '--output=x.patch'", "edit"],
      ["git config '--get' user.name", "read"],
      ["git stash 'list'", "read"],
      ["git reflog 'expire' --all", "edit"],
      ["git 'grep' -n x", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("keeps the forms it already judged", () => {
    for (const [command, role] of [
      ["git --no-pager log", "read"],
      ["git reflog show main", "read"],
      ["git remote -v", "read"],
      ["git remote show origin", "read"],
      ["git stash", "edit"],
      ["git stash pop", "edit"],
      ["git tag v1", "edit"],
      ["git tag -a v1 -m x", "edit"],
      ["git tag -d v1", "edit"],
      ["git -C ~/x frobnicate", "neutral"],
      ["git branch -v", "read"],
      ["git branch -v new-branch", "edit"],
      ["git submodule foreach git pull", "neutral"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });
});

describe("jj and gh api", () => {
  it("reads jj's looks, not its describe", () => {
    for (const [command, role] of [
      ["jj log -r @", "read"],
      ["jj diff --git", "read"],
      ["jj op log", "read"],
      ["jj evolog", "read"],
      ["jj describe -m x", "neutral"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("reads a GET's query fields and GraphQL queries", () => {
    for (const [command, role] of [
      ["gh api -X GET search/issues -f q=repo:o/r", "read"],
      ["gh api --method GET repos/o/r/commits -F per_page=100", "read"],
      ["gh api graphql -f query='{ viewer { login } }'", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("leaves neutral a GraphQL field whose value only the shell knows", () => {
    for (const [command, role] of [
      ['gh api graphql -f query="$Q"', "neutral"],
      ['gh api graphql -f query="$(cat q.graphql)"', "neutral"],
      ["gh api graphql -f query=`cat q`", "neutral"],
      ["gh api graphql -f query='{ viewer { login } }'", "read"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("judges gh api's and jj's quoted words as unquoted ones", () => {
    for (const [command, role] of [
      ['gh api -X "GET" search/issues -f q=x', "read"],
      ["gh api --method 'GET' search/issues -f q=x", "read"],
      ["gh api -X 'POST' repos/o/r/issues", "neutral"],
      ["gh api graphql -F 'query=@q.graphql'", "neutral"],
      ["gh api graphql -F query='@q.graphql'", "neutral"],
      ['gh api graphql -f "query=$Q"', "neutral"],
      ["gh api graphql -f 'query=mutation { x }'", "neutral"],
      ["jj 'log'", "read"],
      ["jj 'describe' -m x", "neutral"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });

  it("keeps jj's and gh api's other forms", () => {
    for (const [command, role] of [
      ["jj -R ~/x status", "read"],
      ["jj bookmark list", "read"],
      ["jj new", "neutral"],
      ["gh api repos/o/r/pulls", "read"],
      ["gh api graphql -f query='mutation { addStar }'", "neutral"],
      ["gh api graphql -F query=@q.graphql", "neutral"],
      ["gh api repos/o/r/issues -f title=x", "neutral"],
      ["gh api -X DELETE repos/o/r/git/refs/heads/x", "neutral"],
    ] as const)
      expect([command, roleOf(command)]).toEqual([command, role]);
  });
});

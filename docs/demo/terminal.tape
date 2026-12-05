# Recorded from the exact published tarball in the cold quickstart workflow.
Output docs/demo/terminal.txt
Set Shell "bash"
Set FontSize 14
Set Width 1000
Set Height 440
Set Theme "Catppuccin Frappe"
Set Padding 20
Set TypingSpeed 25ms
Require npx

Hide
Type `cd "$(mktemp -d)" && cp "$EBB_QUICKSTART_TARBALL" ./ebb-release.tgz && export PS1='$ ' npm_config_cache="$PWD/cache" EBB_DATA_DIR="$PWD/data" NO_COLOR=1 && clear`
Enter
Sleep 500ms
Show
Type "npx -y --package ./ebb-release.tgz ebb check pkg:npm/request@2.88.2"
Enter
Wait+Screen /npm.package.request.deprecated/
Sleep 1s

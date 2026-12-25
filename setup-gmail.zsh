#!/bin/zsh
set -eu
read -r "sender?Gmail sender address: "
read -rs "password?Google app password (hidden): "
echo
GMAIL_USER="$sender" GMAIL_APP_PASSWORD="$password" node check-mail.js --save

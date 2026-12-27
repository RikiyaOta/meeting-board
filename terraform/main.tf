# Cloudflare Access で、開ける人をオーナーだけに制限する。
# - ページのデプロイと独自ドメインは wrangler.jsonc で管理する。ここでは触らない
# - 許可するメールアドレス（共有ポリシー「オーナーのみ」）は platform で管理する。ここでは ID で参照するだけ
terraform {
  required_version = "~> 1.17.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.29.0"
    }
  }

  # platform が作った R2 バケットに置く。接続先と鍵は、ワークフローが環境変数で渡す
  backend "s3" {
    bucket       = "meeting-board-tfstate"
    key          = "terraform.tfstate"
    region       = "auto"
    use_lockfile = true

    # R2 は AWS ではないので、AWS 固有の確認を飛ばす
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
  }
}

provider "cloudflare" {}

variable "account_id" {
  description = "Cloudflare のアカウント ID"
  type        = string
}

variable "access_policy_id" {
  description = "platform が管理する共有の Access ポリシー「オーナーのみ」の ID"
  type        = string
}

resource "cloudflare_zero_trust_access_application" "site" {
  account_id                = var.account_id
  name                      = "meeting-board"
  type                      = "self_hosted"
  domain                    = "meeting-board.rikiyaota.kyoto"
  session_duration          = "720h" # 30日
  app_launcher_visible      = false
  auto_redirect_to_identity = false

  destinations = [{
    type = "public"
    uri  = "meeting-board.rikiyaota.kyoto"
  }]

  policies = [{
    id         = var.access_policy_id
    precedence = 1
  }]
}

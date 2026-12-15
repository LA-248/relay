provider "aws" {
  region  = var.aws_region
  profile = var.aws_profile
}

provider "aws" {
  alias   = "ecr_public"
  region  = "us-east-1"
  profile = var.aws_profile
}

resource "aws_s3_bucket" "this" {
  bucket = var.bucket_name
}

resource "aws_s3_object" "media_folder" {
  bucket  = aws_s3_bucket.this.bucket
  key     = var.media_folder_key
  content = ""
}

resource "aws_s3_bucket_public_access_block" "this" {
  bucket                  = aws_s3_bucket.this.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_ecrpublic_repository" "this" {
  provider        = aws.ecr_public
  repository_name = var.ecr_repo_name
}

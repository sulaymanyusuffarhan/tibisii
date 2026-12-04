# Footer editor

The CMS provides **Footer editor** at `/admin/footer` for users with `pages.manage`. Saving requires `pages.publish` because footer settings are displayed publicly as soon as they are saved.

Editors can update the Kiswahili and English footer description, contact-column heading, and the message displayed while contact details remain unverified. The feature writes to the existing `site_settings` footer JSON group and requires no database migration.

The editor does not change the verified address, phone number, or email. Those remain governed by the contact settings and are displayed only when contact verification is enabled.

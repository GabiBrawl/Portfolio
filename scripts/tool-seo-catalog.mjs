export const TOOL_SEO_CATALOG = [
  {
    id: 'subnet',
    slug: 'subnet-calculator',
    name: 'Subnet Calculator',
    category: 'Networking',
    availability: 'Local',
    seoTitle: 'Online Subnet Calculator — IPv4 CIDR & Subnet Mask Tool | Gabi\'s Tools',
    metaDescription: 'Free online IPv4 subnet calculator. Calculate CIDR ranges, subnet masks, wildcard masks, network and broadcast addresses, and usable host counts locally.',
    keywords: 'subnet calculator, IPv4 subnet calculator, CIDR calculator, subnet mask calculator, wildcard mask, usable hosts, network address calculator',
    lead: 'Calculate IPv4 network ranges, CIDR prefixes, dotted-decimal masks, wildcard masks, and usable host counts instantly in your browser.',
    overview: [
      'Enter any IPv4 address with a slash prefix (such as 192.168.1.42/24) or a dotted-decimal subnet mask (such as 255.255.255.0) to inspect the complete subnet breakdown without sending network details to any server.',
      'Need to size a subnet for a specific number of devices? Use the built-in host-count helper to find the smallest conventional IPv4 CIDR prefix that accommodates your required usable hosts.'
    ],
    features: [
      'Full IPv4 support from /0 through /32, including /31 point-to-point links and /32 single-host routes',
      'Instant conversion between CIDR prefix notation (/24) and contiguous dotted-decimal subnet masks',
      'Displays network address, broadcast address, wildcard mask, first usable host, last usable host, and host counts',
      'One-click /24, /16, and /8 presets plus pasted CIDR input parsing and copyable summary output'
    ],
    howTo: [
      'Type or paste an IPv4 address or full CIDR block like 10.0.0.1/16, or select a /24, /16, or /8 preset.',
      'Adjust the prefix length or enter a dotted-decimal mask such as 255.255.254.0.',
      'Review the calculated range, inspect technical details, or use the host-count helper to pick the smallest matching subnet.'
    ],
    privacy: 'All subnet math executes locally in browser JavaScript. Share links preserve only the address and mask in the URL fragment.',
    faqs: [
      {
        question: 'Can I paste CIDR notation like 192.168.1.42/24 directly?',
        answer: 'Yes. Pasting an IPv4 address with a slash prefix automatically parses both the address and the prefix length.'
      },
      {
        question: 'How does the calculator handle /31 and /32 subnets?',
        answer: 'Following standard conventions, /31 treats both endpoints as usable addresses and /32 represents a single host with no broadcast address.'
      },
      {
        question: 'How do I find the right subnet size for a specific number of hosts?',
        answer: 'Open the host-count helper, enter how many usable host addresses you need, and apply the smallest conventional CIDR prefix it recommends.'
      }
    ],
    scripts: ['tools/subnet/calculator.js', 'tools/subnet/index.js'],
    styles: [],
    related: ['hash-generator', 'base64-encoder-decoder', 'world-clock']
  },
  {
    id: 'password',
    slug: 'password-generator',
    name: 'Password & Passphrase Generator',
    category: 'Security',
    availability: 'Local',
    seoTitle: 'Free Password & Passphrase Generator — Diceware & Entropy | Gabi\'s Tools',
    metaDescription: 'Generate cryptographically random passwords (4–128 chars) or EFF Diceware passphrases (3–20 words) locally in your browser with live bit-entropy calculation.',
    keywords: 'password generator, random password generator, passphrase generator, diceware generator, strong password, entropy calculator, offline password tool',
    lead: 'Create cryptographically random passwords or multi-word Diceware passphrases locally on your device with transparent bit-entropy estimates.',
    overview: [
      'Generate strong, unbiased passwords from 4 to 128 characters using your browser\'s Web Crypto API (crypto.getRandomValues with rejection sampling to avoid modulo bias).',
      'Switch to Passphrase mode to build memorable 3-to-20-word passphrases drawn from the full 7,776-word EFF Diceware list with customizable separators.'
    ],
    features: [
      'Cryptographically secure randomness via crypto.getRandomValues with rejection sampling',
      'Password mode: 4–128 characters with toggleable uppercase, lowercase, digits, and symbols',
      'Passphrase mode: 3–20 words from the 7,776-word EFF wordlist with hyphen, space, period, or underscore separators',
      'Real-time entropy readout in bits with an expandable calculation breakdown'
    ],
    howTo: [
      'Choose Password mode for character strings or Passphrase mode for Diceware words.',
      'Set your desired character length or word count and select allowed character sets or separators.',
      'Click Regenerate for a fresh secret and Copy to place it on your clipboard.'
    ],
    privacy: 'Passwords and passphrases are generated entirely on your device, never transmitted over the network, and never included in share links.',
    faqs: [
      {
        question: 'Are generated passwords sent to a server or stored?',
        answer: 'No. Everything runs strictly in memory inside your browser tab using Web Crypto random generation, and share links never include generated values.'
      },
      {
        question: 'How is password entropy calculated?',
        answer: 'Entropy is calculated from the exact size of your active character or word pool raised to the chosen length, expressed in bits.'
      },
      {
        question: 'What is the difference between Password and Passphrase mode?',
        answer: 'Password mode mixes random letters, digits, and symbols, while Passphrase mode combines random words from a 7,776-word Diceware list for high entropy that is easier to type.'
      }
    ],
    scripts: ['tools/password/wordlist.js', 'tools/password/generator.js', 'tools/password/index.js'],
    styles: [],
    related: ['totp-code-generator', 'hash-generator', 'qr-code-generator']
  },
  {
    id: 'totp',
    slug: 'totp-code-generator',
    name: 'TOTP Code Generator',
    category: 'Security',
    availability: 'Local',
    seoTitle: 'Online TOTP 2FA Code Generator — Browser Authenticator | Gabi\'s Tools',
    metaDescription: 'Generate RFC 6238 TOTP two-factor authentication codes locally from Base32 secrets or otpauth:// URIs using SHA-1, SHA-256, or SHA-512 in your browser.',
    keywords: 'TOTP generator, 2FA code generator, online authenticator, Base32 TOTP, otpauth URI, RFC 6238, two factor authentication tool',
    lead: 'Generate live RFC 6238 two-factor authentication codes from Base32 setup keys or otpauth:// URIs using Web Crypto HMAC in your browser.',
    overview: [
      'Test or recover TOTP two-factor authentication tokens directly on your device without installing an app or uploading secret keys to third-party servers.',
      'Paste a Base32 setup secret or import an otpauth://totp/ URI to view live 6- or 8-digit passcodes with countdown timers and optional tab-only pinning.'
    ],
    features: [
      'RFC 6238 compliant HMAC-based time codes via browser Web Crypto (SHA-1, SHA-256, and SHA-512)',
      'Supports Base32 secret keys and standard otpauth://totp/ setup URI imports',
      'Configurable 6- or 8-digit output codes and custom 30s or 60s refresh periods',
      'Tab-scoped session pins with JSON import/export and UTCtime clock sync with device fallback'
    ],
    howTo: [
      'Enter an account label and Base32 secret, or click Import setup URI to paste an otpauth:// link.',
      'Expand Advanced settings if your service requires SHA-256, SHA-512, 8 digits, or a 60-second period.',
      'Add the authenticator to view the live countdown and copy the current 2FA code.'
    ],
    privacy: 'Your Base32 secrets stay in browser memory and tab sessionStorage only—they are never uploaded or embedded in share links.',
    faqs: [
      {
        question: 'Is it safe to test a TOTP secret here?',
        answer: 'All HMAC-SHA calculations run locally via your browser\'s Web Crypto API, and secrets are never sent to a server or added to share URLs.'
      },
      {
        question: 'Which algorithms and code lengths are supported?',
        answer: 'The generator supports SHA-1, SHA-256, and SHA-512 algorithms, 6-digit or 8-digit codes, and 30-second or 60-second periods.'
      },
      {
        question: 'Why does the tool check UTC time?',
        answer: 'TOTP codes depend on accurate UTC timestamps; syncing against UTCtime helps prevent drift if your local system clock is slightly off.'
      }
    ],
    scripts: ['tools/totp/generator.js', 'tools/totp/index.js'],
    styles: [],
    related: ['password-generator', 'hash-generator', 'qr-code-scanner']
  },
  {
    id: 'hash',
    slug: 'hash-generator',
    name: 'Hash Generator',
    category: 'Security',
    availability: 'Local',
    seoTitle: 'Free SHA-256 Hash Generator — Text & File Checksum Online | Gabi\'s Tools',
    metaDescription: 'Generate SHA-256, SHA-512, SHA-384, and SHA-1 checksums for text or local files up to 100 MB directly in your browser without uploading anything.',
    keywords: 'hash generator, SHA-256 generator, SHA256 checksum, file hash calculator, SHA-512 generator, SHA-1 checksum, online hash tool',
    lead: 'Compute SHA-256, SHA-384, SHA-512, and legacy SHA-1 checksums for text or local files up to 100 MB without uploading anything.',
    overview: [
      'Verify downloads, inspect API payloads, or compute cryptographic digests instantly using the browser\'s native Web Crypto API.',
      'Switch seamlessly between UTF-8 text input and drag-and-drop file hashing, with both hexadecimal and Base64 checksum output formats.'
    ],
    features: [
      'Supports SHA-256 (default), SHA-384, SHA-512, and legacy SHA-1 algorithms',
      'Hash plain UTF-8 text or drag and drop local files up to 100 MB',
      'Switch output formatting between lowercase Hex and Base64 with one-click copy',
      'Keyboard shortcut support (Ctrl/Cmd + Enter) and instant client-side Web Crypto execution'
    ],
    howTo: [
      'Pick Text or File mode at the top of the workspace and choose your SHA algorithm.',
      'Type or paste text, or drop a local file into the upload zone.',
      'Click Generate hash and switch between Hex or Base64 output before copying the checksum.'
    ],
    privacy: 'Text and files never leave your device. Hashing happens locally through crypto.subtle.digest, and share links only save the mode and algorithm.',
    faqs: [
      {
        question: 'Are my files uploaded when generating a file checksum?',
        answer: 'No. Files are read locally by your browser and hashed on your device via Web Crypto—nothing is ever transmitted over the network.'
      },
      {
        question: 'What hash algorithms are included?',
        answer: 'You can compute SHA-256, SHA-384, SHA-512, and legacy SHA-1 digests in either Hex or Base64 encoding.'
      },
      {
        question: 'What is the maximum file size supported?',
        answer: 'Local file hashing supports files up to 100 MB directly inside the browser.'
      }
    ],
    scripts: ['tools/hash/generator.js', 'tools/hash/index.js'],
    styles: [],
    related: ['base64-encoder-decoder', 'text-encryption', 'password-generator']
  },
  {
    id: 'sweep',
    slug: 'audio-frequency-sweep',
    name: 'Audio Check (Frequency Sweep)',
    category: 'Audio & Electronics',
    availability: 'Local',
    seoTitle: 'Online Audio Frequency Sweep Generator (20 Hz–20 kHz) | Gabi\'s Tools',
    metaDescription: 'Play and export 20 Hz to 20 kHz audio frequency sweeps with sine, triangle, square, or sawtooth waveforms, linear or logarithmic curves, and 16-bit WAV download.',
    keywords: 'frequency sweep generator, audio frequency sweep, 20hz to 20khz test, speaker test tone, headphone frequency response, sine sweep WAV export',
    lead: 'Test speakers, headphones, room acoustics, and hearing range with precision 20 Hz–20 kHz frequency sweeps and uncompressed WAV export.',
    overview: [
      'Audio Check synthesizes smooth frequency sweeps in real time using the Web Audio API, displaying live frequency, acoustic band classification, and musical pitch estimation.',
      'Customize start and end frequencies (10 Hz–24 kHz), duration (0.5–60s), waveform shape, logarithmic or linear progression, and export a clean 16-bit PCM WAV file.'
    ],
    features: [
      'Real-time frequency sweep playback across 20 Hz–20 kHz (10 Hz–24 kHz bounds)',
      'Selectable sine, triangle, square, and sawtooth waveforms with logarithmic (exponential) or linear curves',
      'Live acoustic band readout, musical note + cents estimation, and dBFS perceptual volume scaling',
      'One-click uncompressed 16-bit PCM WAV export and copyable sweep specification summary'
    ],
    howTo: [
      'Set your start frequency, end frequency, duration, waveform, and sweep curve.',
      'Lower your speaker or headphone volume to a comfortable level, then press Start sweep.',
      'Click Download WAV anytime to save the synthesized sweep as a local WAV audio file.'
    ],
    privacy: 'All audio synthesis and WAV encoding run locally in your browser. Share links store only sweep configuration parameters.',
    faqs: [
      {
        question: 'Should I use an exponential or linear frequency sweep?',
        answer: 'Exponential (logarithmic) sweeps spend equal time per octave and match human pitch perception, making them ideal for testing speakers and headphones.'
      },
      {
        question: 'Can I download the frequency sweep as a WAV file?',
        answer: 'Yes. Clicking Download WAV renders an uncompressed 16-bit PCM WAV file directly in your browser without needing an external server.'
      },
      {
        question: 'Is it safe to run high-volume sweeps on headphones?',
        answer: 'Always start at low volume (the default is 40%) and avoid high levels around sensitive frequencies or square/sawtooth waveforms.'
      }
    ],
    scripts: ['tools/sweep/generator.js', 'tools/sweep/index.js'],
    styles: ['tools/sweep/sweep.css'],
    related: ['resistor-color-code-calculator', 'world-clock', 'subnet-calculator']
  },
  {
    id: 'resistor',
    slug: 'resistor-color-code-calculator',
    name: 'Resistor Color Codes',
    category: 'Audio & Electronics',
    availability: 'Local',
    seoTitle: 'Resistor Color Code Calculator — 3, 4, 5 & 6 Band Decoder | Gabi\'s Tools',
    metaDescription: 'Free online resistor color code calculator. Decode 3, 4, 5, and 6-band resistor colors into ohms, tolerance, and ppm/K or find color bands from any value.',
    keywords: 'resistor color code calculator, 4 band resistor calculator, 5 band resistor color code, ohm resistor decoder, resistor bands to value, electronics calculator',
    lead: 'Decode 3-, 4-, 5-, and 6-band axial resistor color stripes into ohms, tolerance, and temperature coefficient—or enter a value to find the bands.',
    overview: [
      'Quickly identify through-hole resistor values on your workbench by clicking color bands or typing a target resistance in Ω, kΩ, MΩ, or GΩ.',
      'Supports 3-band (±20%), 4-band standard precision, 5-band high-precision, and 6-band resistors with temperature coefficient (ppm/K).'
    ],
    features: [
      'Bidirectional decoding: Bands to value and Value to bands modes',
      'Full support for 3-, 4-, 5-, and 6-band resistors with interactive color preview',
      'Handles Ω, kΩ, MΩ, and GΩ units, standard tolerances (±0.05% to ±20%), and 6-band temperature coefficients',
      'Runs offline and encodes the selected resistor in shareable URLs'
    ],
    howTo: [
      'Pick 3, 4, 5, or 6 bands depending on your physical resistor.',
      'In Bands to value mode, select the color of each stripe from left to right to read the resistance.',
      'Switch to Value to bands mode to enter an ohm value and tolerance and preview the matching colors.'
    ],
    privacy: 'Runs completely offline in your browser with zero tracking.',
    faqs: [
      {
        question: 'How do I tell which end of a resistor to read first?',
        answer: 'The tolerance band (often gold or silver on 4-band resistors) sits slightly separated from the digit and multiplier bands at the right end.'
      },
      {
        question: 'Does this calculator support 5-band and 6-band precision resistors?',
        answer: 'Yes. Select 5 bands for three significant digits plus multiplier and tolerance, or 6 bands to include the temperature coefficient in ppm/K.'
      },
      {
        question: 'Can I convert a resistance value back into color bands?',
        answer: 'Yes. Click Value to bands, enter a resistance and unit (Ω, kΩ, MΩ, or GΩ), and choose your band count and tolerance.'
      }
    ],
    scripts: ['tools/resistor/calculator.js', 'tools/resistor/index.js'],
    styles: [],
    related: ['audio-frequency-sweep', 'subnet-calculator', 'base64-encoder-decoder']
  },
  {
    id: 'pcb-trace',
    slug: 'pcb-trace-width-calculator',
    name: 'PCB Trace Width Calculator',
    category: 'Audio & Electronics',
    availability: 'Local',
    seoTitle: "PCB Trace Width Calculator (IPC-2221) | Gabi's Tools",
    metaDescription: 'Estimate PCB trace widths for internal and external layers using IPC-2221, with current in amps, 1 or 2 oz copper, and allowable temperature rise.',
    keywords: 'PCB trace width calculator, IPC-2221, PCB copper weight, PCB current capacity, PCB trace width in mils',
    lead: 'Calculate estimated minimum widths for internal and external PCB traces in millimeters and mils.',
    overview: [
      'Use the IPC-2221 empirical equation to estimate the cross-sectional area needed for a given current and temperature rise. The calculator divides that area by the nominal copper thickness to find the trace width.',
      'The estimate uses different coefficients for internal and external layers. Actual temperatures depend on your board stackup, nearby copper, and airflow.'
    ],
    features: [
      'Live width estimates for internal and external layers',
      'Millimeters and mils shown side by side',
      '1 oz and 2 oz nominal copper thicknesses',
      'Shareable input settings'
    ],
    howTo: [
      'Enter the trace current in amps.',
      'Select the nominal copper weight for the layer.',
      'Enter the allowable temperature rise above ambient in degrees Celsius.'
    ],
    privacy: 'Calculations run locally in your browser. Share links include the selected current, copper weight, and temperature rise.',
    faqs: [
      {
        question: 'Why do internal and external trace widths differ?',
        answer: 'IPC-2221 uses different empirical coefficients for inner and outer layers. The internal-layer coefficient gives a wider trace for the same current and temperature rise.'
      },
      {
        question: 'What does copper weight mean?',
        answer: 'Copper weight is measured in ounces per square foot. The calculator uses nominal thicknesses of about 35 µm for 1 oz and 70 µm for 2 oz.'
      },
      {
        question: 'What is the temperature rise input?',
        answer: 'It is the maximum increase above ambient temperature. For example, 10 °C of rise over a 25 °C ambient temperature gives a target trace temperature of 35 °C.'
      }
    ],
    scripts: ['tools/pcb-trace/calculator.js', 'tools/pcb-trace/index.js'],
    styles: [],
    related: ['resistor-color-code-calculator', 'audio-frequency-sweep', '3d-model-viewer']
  },
  {
    id: 'cron-chmod',
    slug: 'cron-chmod-calculator',
    name: 'Cron Expression Calculator',
    category: 'System',
    availability: 'Local',
    seoTitle: "Cron Expression Calculator | Gabi's Tools",
    metaDescription: 'Validate five-field cron expressions and preview their next five runs in UTC.',
    keywords: 'cron expression calculator, cron schedule preview, crontab, UTC cron',
    lead: 'Validate a cron expression and see when it will run.',
    overview: [
      'The cron calculator validates standard five-field expressions, including lists, ranges, steps, month and weekday names, and aliases such as @daily.'
    ],
    features: [
      'Next five matching cron runs in UTC',
      'Cron presets for common schedules',
      'Copy or share the current expression'
    ],
    howTo: [
      'Enter a five-field expression or select a preset.',
      'Check the upcoming runs in UTC.'
    ],
    privacy: 'Calculations run locally in your browser. Share links include the cron expression.',
    faqs: [
      {
        question: 'What time zone does the cron preview use?',
        answer: 'The expression is evaluated in UTC. A cron daemon can use a different time zone depending on its configuration.'
      },
      {
        question: 'How do day of month and day of week interact?',
        answer: 'When both fields are restricted, a match in either field counts. When a field starts with an asterisk, both fields must match.'
      }
    ],
    scripts: ['tools/cron-chmod/calculator.js', 'tools/cron-chmod/index.js'],
    styles: [],
    related: ['world-clock', 'chmod-permissions-calculator', 'hash-generator']
  },
  {
    id: 'chmod',
    slug: 'chmod-permissions-calculator',
    name: 'Chmod Permissions Calculator',
    category: 'System',
    availability: 'Local',
    seoTitle: "Chmod Permissions Calculator | Gabi's Tools",
    metaDescription: 'Convert Unix file permissions between octal and symbolic notation and toggle owner, group, other, and special permission bits.',
    keywords: 'chmod calculator, Unix permissions, file mode, octal permissions, rwxr-xr-x',
    lead: 'Convert Unix permission modes or build a mode by choosing individual bits.',
    overview: [
      'Convert between octal modes such as 755 and symbolic permissions such as rwxr-xr-x.',
      'Adjust owner, group, and other permissions, plus setuid, setgid, and sticky bits.'
    ],
    features: [
      'Live two-way octal and symbolic conversion',
      'Read, write, execute, and special bit toggles',
      'Copy the octal mode or share the current settings'
    ],
    howTo: [
      'Enter an octal or symbolic mode, or toggle the permission bits.',
      'Read the equivalent mode or click Copy octal.'
    ],
    privacy: 'Calculations run locally in your browser. Share links include the octal mode.',
    faqs: [
      {
        question: 'What does a fourth octal digit represent?',
        answer: 'The leading digit represents special bits. Setuid is 4, setgid is 2, and sticky is 1. Add those values when combining bits.'
      },
      {
        question: 'Can I paste permissions from ls?',
        answer: 'Yes. The symbolic field accepts permissions with a file type prefix, such as drwxr-xr-x.'
      }
    ],
    scripts: ['tools/cron-chmod/calculator.js', 'tools/chmod/index.js'],
    styles: [],
    related: ['cron-chmod-calculator', 'hash-generator', 'world-clock']
  },
  {
    id: 'relay-chat',
    slug: 'relay-chat',
    name: 'Relay Chat',
    category: 'Networking',
    availability: 'Peer-to-peer',
    seoTitle: "Relay Chat — Browser Chat, File Sharing & Audio Calls | Gabi's Tools",
    metaDescription: 'Open a peer-to-peer chat room by invite. Send messages, react, share files, and join audio calls directly between browsers.',
    keywords: 'browser chat room, peer-to-peer chat, WebRTC audio call, private invite room',
    lead: 'Start a browser chat room for up to eight people and share its invite.',
    overview: [
      'Use channels for group conversations or select a participant to message them directly. React to messages, turn on a chime, or join room audio with microphone and listening controls.',
      'Upload and receive files at the same time. Large files stream to disk where the browser supports it, with SHA-256 verification. Enable automatic previews to receive small images inline.'
    ],
    features: [
      'Invite links and QR codes with optional room passwords',
      'Text channels, direct messages, emoji reactions, and opt-in history sharing',
      'Simultaneous file transfers and optional inline image previews',
      'Phone-confirmed QR pairing for desktop browsers',
      'Dedicated voice channels with microphone, mute, and deafen controls'
    ],
    howTo: [
      'Create a room, paste an invite, or scan a room invite QR code to join.',
      'Open Invite to copy the link or show the room QR code, and rename yourself inside the room drawer.',
      'Choose a text channel, voice channel, or person to chat, send files, or talk.',
      'To bring a PC into your room, open Scan in the room and point it at the PC pairing QR code, then confirm on your phone.'
    ],
    privacy: 'Messages stay in the open tab unless a room member enables opt-in history sharing for newcomers. Public Nostr relays help browsers connect. Connected peers exchange messages, files, and audio directly and can see each other’s IP addresses.',
    faqs: [
      {
        question: 'Does Relay Chat save message history?',
        answer: 'Messages stay in your open tab. Newcomers only see earlier public channel messages if an existing member enables opt-in history sharing.'
      },
      {
        question: 'Can I join chat without enabling my microphone?',
        answer: 'Yes. The browser requests microphone access only when you join a voice channel.'
      },
      {
        question: 'Why might a device fail to connect?',
        answer: 'Some networks block direct WebRTC links. Relay Chat uses STUN for discovery and has no TURN relay.'
      }
    ],
    scripts: ['tools/qr/qrcodegen.js', 'tools/qr/jsQR.js', 'tools/relay-chat/index.js'],
    styles: ['tools/relay-chat/style.css'],
    related: ['peer-to-peer-file-share']
  },
  {
    id: 'peer-share',
    slug: 'peer-to-peer-file-share',
    name: 'Peer-to-Peer File Share',
    category: 'Networking',
    availability: 'Peer-to-peer',
    seoTitle: "Peer-to-Peer File Share — Browser WebRTC Transfer | Gabi's Tools",
    metaDescription: 'Send a file directly between browsers with WebRTC. Pair through a public-relay invite or exchange manual pairing codes by text or QR.',
    keywords: 'WebRTC file sharing, browser peer to peer file transfer, manual WebRTC signaling, LAN file share',
    lead: 'Share messages and SHA-256 verified files over WebRTC in a Quick room for 2–25 people or through Manual pairing.',
    overview: [
      'Quick rooms use public Nostr relays for signaling. The host sets the room limit between 2 and 25 people, including themselves, and can change it while the room is open. Manual pairing exchanges SDP offers and answers without a signaling server.',
      'Receivers approve each incoming transfer, can resume interrupted transfers from disk, and verify full-file SHA-256 digests and DTLS 4-word SAS codes.'
    ],
    features: [
      'Quick room invites with a host-editable limit of 2–25 people and client-side room locking',
      'Manual offer and answer codes with QR images and no signaling server',
      'Drag-and-drop file queue with speed, ETA, byte-offset resume, and SHA-256 verification',
      'Group chat with timestamps, clipboard text/image paste, and DTLS 4-word SAS verification'
    ],
    howTo: [
      'Create a Quick room, choose a room limit, and share the invite link or QR code. For Manual pairing, exchange offer and answer codes.',
      'Compare the 4-word verification code out-of-band to confirm DTLS keys match.',
      'Drop files, paste images, or choose files. With multiple peers connected, select one or all recipients.',
      'On the receiving device, review the name and size, accept or resume, and verify the SHA-256 badge before downloading.'
    ],
    privacy: 'Quick rooms use third-party relays for signaling. File data goes directly peer-to-peer, and connected peers can see each other\'s IP addresses.',
    faqs: [
      {
        question: 'Does Quick room need an account or API key?',
        answer: 'The current public Nostr relays require no account or API key. Availability and rate limits depend on each relay.'
      },
      {
        question: 'Why can two devices fail to connect?',
        answer: 'Some carrier networks, firewalls, and NAT configurations block direct WebRTC connections. The tool does not include a TURN relay.'
      },
      {
        question: 'How are large files saved?',
        answer: 'File Share can write to a chosen folder or stage the file in disk-backed browser storage for download. Available disk space and browser storage quota determine how large a file can be. When neither option works, an in-memory fallback supports up to 256 MiB.'
      }
    ],
    scripts: ['tools/qr/qrcodegen.js', 'tools/qr/jsQR.js', 'tools/peer-share/index.js'],
    styles: [],
    related: ['qr-code-generator', 'qr-code-scanner', 'hash-generator']
  },
  {
    id: 'palette',
    slug: 'color-palette-generator',
    name: 'Color Palettes',
    category: 'Design',
    availability: 'Local',
    seoTitle: 'Online Color Palette Generator — Hex, CSS & JSON Export | Gabi\'s Tools',
    metaDescription: 'Generate, edit, and lock 5-color palettes using analogous, complementary, triadic, and monochromatic harmonies. Preview contrast and export Hex, CSS, or JSON.',
    keywords: 'color palette generator, color scheme generator, hex color palette, CSS variables palette, complementary color generator, UI color preview',
    lead: 'Create harmonious five-color palettes with lockable swatches, live UI previews, keyboard generation, undo history, and Hex/CSS/JSON exports.',
    overview: [
      'Explore balanced UI color schemes using Analogous, Complementary, Triadic, and Monochromatic color harmonies while keeping readable dark, mid-tone, and light roles.',
      'Edit any hex code directly, lock favorite swatches so they anchor future generations, preview contrast in a sample layout, and export CSS custom properties or JSON.'
    ],
    features: [
      'Four harmony generators: Analogous, Complementary, Triadic, and Monochromatic',
      'Lock individual swatches to anchor generation, press Space to shuffle unlocked slots, and use bounded Undo history',
      'Direct hex editing, curated starter presets, and live UI preview with contrast-aware foreground text',
      'One-click export to Hex list, CSS variables, or JSON'
    ],
    howTo: [
      'Select a color harmony mode or click a curated preset to start.',
      'Lock any swatch you want to keep, then press Generate palette (or Space) to iterate on the remaining slots.',
      'Check the UI preview and copy your palette as Hex codes, CSS variables, or JSON.'
    ],
    privacy: 'All color generation runs locally in your browser; share links save your five hex colors, locks, and harmony mode in the URL hash.',
    faqs: [
      {
        question: 'How does locking a color swatch work?',
        answer: 'Locking a swatch preserves its exact hex color and uses it as the anchor hue when generating new matching colors in the remaining unlocked slots.'
      },
      {
        question: 'What export formats are available?',
        answer: 'You can copy the palette as plain Hex codes, ready-to-paste CSS custom properties (:root variables), or structured JSON.'
      },
      {
        question: 'Is there a keyboard shortcut to generate palettes quickly?',
        answer: 'Yes. Focus the palette workspace and press the Spacebar to generate a new set of unlocked colors.'
      }
    ],
    scripts: ['tools/palette/generator.js', 'tools/palette/index.js'],
    styles: ['tools/palette/palette.css'],
    related: ['unicode-text-styles', 'invisible-characters', 'qr-code-generator']
  },
  {
    id: 'text',
    slug: 'unicode-text-styles',
    name: 'Text Styles',
    category: 'Design',
    availability: 'Local',
    seoTitle: 'Unicode Text Styles & Gothic Font Generator — 18 Copyable Fonts | Gabi\'s Tools',
    metaDescription: 'Convert plain text into 18 copyable Unicode styles including Gothic, Bold Gothic, Script, Double-struck, Monospace, Circled, Wide, Underlined, and Strikethrough.',
    keywords: 'fancy text generator, gothic text generator, unicode font generator, cursive text copy paste, bold italic text generator, monospace text converter',
    lead: 'Transform plain text into 18 copy-and-paste Unicode styles—including Gothic, Script, Double-struck, Monospace, Circled, Wide, and Strikethrough.',
    overview: [
      'Instantly preview your bio, handle, or headline across 18 Unicode alphabets grouped into Gothic, Classic, Script, Clean, and Playful styles.',
      'Uses proper Unicode Mathematical Alphanumeric Symbols and legacy Letterlike Symbols exceptions (such as ℭ, ℌ, ℬ, and ℝ) so letters render cleanly across modern apps.'
    ],
    features: [
      '18 live-updating styles: Bold Gothic, Gothic, Bold, Italic, Bold Italic, Script, Bold Script, Double-struck, Sans Serif, Sans Bold, Sans Italic, Sans Bold Italic, Monospace, Circled, Wide, Spaced, Underlined, and Strikethrough',
      'Category filters (All styles, Gothic, Classic, Script, Clean, Playful) with live style counts',
      'Single-style copy buttons, copy-all-visible styles, and plain-text fallback drawer',
      'Preserves accents, punctuation, emojis, and line breaks'
    ],
    howTo: [
      'Type or paste your text (up to 2,000 characters) into the input box.',
      'Optionally filter by style group such as Gothic, Script, Clean, or Playful.',
      'Click Copy on any preview card or use Copy visible styles to grab all filtered variants at once.'
    ],
    privacy: 'Text conversion runs purely in your browser using local Unicode character mapping.',
    faqs: [
      {
        question: 'Are these real fonts or copyable Unicode characters?',
        answer: 'They are standard Unicode characters from the Mathematical Alphanumeric, Letterlike, Enclosed, and Fullwidth blocks, so you can paste them into bios, chats, and documents without installing fonts.'
      },
      {
        question: 'Why do some styles leave digits or accented letters unchanged?',
        answer: 'Unicode only defines styled digits for certain blocks (such as Bold, Double-struck, Sans, Monospace, Circled, and Wide), so unsupported characters pass through unchanged.'
      },
      {
        question: 'What about screen readers and accessibility?',
        answer: 'Decorative Unicode math symbols can sound unusual in screen readers, so use them sparingly for headings or display names rather than long body paragraphs.'
      }
    ],
    scripts: ['tools/text/generator.js', 'tools/text/index.js'],
    styles: [],
    related: ['invisible-characters', 'color-palette-generator', 'base64-encoder-decoder']
  },
  {
    id: 'invisible',
    slug: 'invisible-characters',
    name: 'Invisible Characters',
    category: 'Design',
    availability: 'Local',
    seoTitle: 'Invisible Characters Copy & Paste — Blank Text & Zero-Width Spaces | Gabi\'s Tools',
    metaDescription: 'Copy blank Unicode characters (U+2800, U+3164), special typographic spaces (NBSP, thin, em, figure space), and zero-width characters (U+200B, ZWJ, Word Joiner).',
    keywords: 'invisible character, blank text copy paste, zero width space copy, empty character, U+2800 braille blank, U+3164 hangul filler, special spaces unicode',
    lead: 'One-click copy for blank Unicode characters, typographic spaces, and zero-width characters with exact Unicode code points.',
    overview: [
      'Need an empty character for formatting, preventing unwanted line breaks, or testing whitespace handling? Browse organized blank characters, special spaces, and zero-width code points with descriptions of what each one does.',
      'Includes Braille Pattern Blank (U+2800), Hangul Filler (U+3164), No-Break Space (U+00A0), Thin Space (U+2009), Zero Width Space (U+200B), Zero Width Joiner (U+200D), and Word Joiner (U+2060).'
    ],
    features: [
      'Blank characters: Braille Pattern Blank (U+2800) and Hangul Filler (U+3164)',
      'Special spaces: No-Break Space (U+00A0), En Space (U+2002), Em Space (U+2003), Figure Space (U+2007), Thin Space (U+2009), Narrow No-Break Space (U+202F), and Ideographic Space (U+3000)',
      'Zero-width characters: Zero Width Space (U+200B), Zero Width Non-Joiner (U+200C), Zero Width Joiner (U+200D), and Word Joiner (U+2060)',
      'One-click clipboard copy plus a Manual copy fallback input'
    ],
    howTo: [
      'Find the blank character, typographic space, or zero-width code point you need.',
      'Click Copy next to the row to place that exact Unicode character onto your clipboard.',
      'If clipboard access is blocked, open Manual copy to select the last copied character directly.'
    ],
    privacy: 'Everything happens locally in your browser with no tracking or network requests.',
    faqs: [
      {
        question: 'Which invisible character works best as blank text?',
        answer: 'Braille Pattern Blank (U+2800) and Hangul Filler (U+3164) appear blank in most fonts and are commonly accepted where regular spaces get trimmed, though some apps filter them out.'
      },
      {
        question: 'What is the difference between Zero Width Space (U+200B) and Word Joiner (U+2060)?',
        answer: 'Zero Width Space allows a line break without adding visible space, while Word Joiner prevents a line break between adjacent characters without adding visible width.'
      },
      {
        question: 'Why use Narrow No-Break Space or Figure Space?',
        answer: 'Figure Space matches the width of digits for tabular alignment, while Thin and Narrow No-Break Spaces keep numbers and units cleanly spaced on the same line.'
      }
    ],
    scripts: ['tools/invisible/index.js'],
    styles: [],
    related: ['unicode-text-styles', 'base64-encoder-decoder', 'color-palette-generator']
  },
  {
    id: 'base64',
    slug: 'base64-encoder-decoder',
    name: 'Text Converter',
    category: 'Codes',
    availability: 'Local',
    seoTitle: "Text Converter — Base64, Hex, Binary & Morse | Gabi's Tools",
    metaDescription: 'Encode and decode Base64, Base64URL, Hex, Binary, and Morse or apply Reverse, ROT13, Atbash, and Caesar with live results in your browser.',
    keywords: 'base64 encoder, base64url decoder, hex converter, binary converter, morse code, text transformations',
    lead: 'Encode, decode, or transform text and see the result as you type.',
    overview: [
      'Convert text to or from Base64, Base64URL, Hex, Binary, and Morse.',
      'Reverse text or apply ROT13, Atbash, or a Caesar shift.'
    ],
    features: [
      'UTF-8 encoding and decoding with Base64, Base64URL, Hex, and Binary',
      'Live conversion while typing',
      'One-click copying and reverse conversion'
    ],
    howTo: [
      'Select an encoding or text transformation.',
      'Switch the direction if you want to decode, then enter your text.',
      'Copy the result or convert it back.'
    ],
    privacy: 'Text stays on your device. Share links include tool settings only.',
    faqs: [
      {
        question: 'Does the decoder handle URL-safe Base64 (Base64URL)?',
        answer: 'Yes. Decode mode normalizes - and _ characters as well as whitespace/newlines automatically before decoding UTF-8 bytes.'
      },
      {
        question: 'Does Base64 work properly with emojis and non-ASCII characters?',
        answer: 'Yes. Text is encoded to UTF-8 bytes before Base64 conversion so multi-byte characters and emojis round-trip cleanly.'
      },
      {
        question: 'Is Base64 encryption?',
        answer: 'No. Base64 is a reversible text encoding for binary or UTF-8 data, not encryption or security.'
      }
    ],
    scripts: ['tools/base64/codec.js', 'tools/base64/transforms.js', 'tools/text-io.js', 'tools/base64/index.js'],
    styles: [],
    related: ['hash-generator', 'text-encryption', 'qr-code-generator']
  },
  {
    id: 'encryption',
    slug: 'text-encryption',
    name: 'Text Encryption',
    category: 'Security',
    availability: 'Local',
    seoTitle: "Text Encryption — AES-256-GCM & Legacy Ciphers | Gabi's Tools",
    metaDescription: 'Encrypt and decrypt text locally with a passphrase using AES-256-GCM, or work with legacy CryptoJS ciphertext using Triple DES, Rabbit, or RC4.',
    keywords: 'text encryption, AES-256-GCM, encrypt text, decrypt text, passphrase, CryptoJS',
    lead: 'Encrypt or decrypt text using a passphrase. AES-256-GCM is selected by default.',
    overview: [
      'Encrypt text with AES-256-GCM and use the same passphrase to decrypt the result.',
      'Triple DES, Rabbit, and RC4 are available for legacy CryptoJS ciphertext.'
    ],
    features: [
      'AES-256-GCM with PBKDF2 key derivation',
      'Triple DES, Rabbit, and RC4 compatibility',
      'Copy ciphertext or plaintext directly from the browser'
    ],
    howTo: [
      'Choose a cipher and switch direction if you want to decrypt.',
      'Enter the text and a passphrase, then press Encrypt or Decrypt.'
    ],
    privacy: 'Plaintext, ciphertext, and passphrases stay on your device. Share links include the cipher and direction only.',
    faqs: [
      {
        question: 'What format does the AES-256-GCM option use?',
        answer: 'It uses the aes256gcm-v1 format, which carries the salt and nonce alongside the authenticated ciphertext.'
      },
      {
        question: 'What format do the legacy ciphers use?',
        answer: 'Triple DES, Rabbit, and RC4 use the CryptoJS salted passphrase format.'
      }
    ],
    scripts: ['tools/text-io.js', 'tools/encryption/index.js'],
    styles: [],
    related: ['base64-encoder-decoder', 'hash-generator', 'password-generator']
  },
  {
    id: 'qr-generator',
    slug: 'qr-code-generator',
    name: 'QR Generator',
    category: 'Codes',
    availability: 'Local',
    seoTitle: 'Free QR Code Generator — URL, Wi-Fi, vCard, PNG & SVG | Gabi\'s Tools',
    metaDescription: 'Create downloadable PNG and SVG QR codes locally for links, Wi-Fi networks, vCard contacts, email, phone, SMS, and GPS coordinates—with optional center logos.',
    keywords: 'QR code generator, free QR code maker, WiFi QR code generator, SVG QR code, PNG QR code with logo, vCard QR code',
    lead: 'Build crisp PNG and SVG QR codes locally for URLs, Wi-Fi networks, vCard contacts, emails, phone numbers, SMS messages, and map coordinates.',
    overview: [
      'Generate crisp, tracker-free static QR codes using Project Nayuki\'s QR Code generator—without dynamic redirect wrappers, sign-ups, or expirations.',
      'Add an optional center logo (PNG, JPEG, WebP, or SVG) and tune error correction levels (L, M, Q, H) before downloading vector SVG or high-DPI PNG files.'
    ],
    features: [
      '7 content templates: Text or link, Wi-Fi network (WPA/WPA2/WPA3, WEP, Open, hidden SSID), Email, Phone call, Text message, Contact card (vCard), and Map location',
      'Optional center logo embedding with safe white backing aligned to QR modules',
      'Selectable Error Correction levels: Low (L), Medium (M), Quartile (Q), and High (H)',
      'Instant vector SVG and raster PNG downloads with zero third-party tracking redirects'
    ],
    howTo: [
      'Select the Content type (link, Wi-Fi, contact card, email, phone, SMS, or coordinates) and fill in the fields.',
      'Optionally add a center logo and adjust Error correction under Advanced settings.',
      'Download your finished QR code as a crisp SVG or PNG.'
    ],
    privacy: 'QR codes and embedded logos are rendered 100% locally in your browser; Wi-Fi passwords and contact data never touch a server.',
    faqs: [
      {
        question: 'Do these QR codes expire or go through a tracking link?',
        answer: 'No. Every QR code encodes your exact payload directly with no intermediary shortlinks, analytics redirects, or scan limits.'
      },
      {
        question: 'How do I make a Wi-Fi QR code?',
        answer: 'Select Wi-Fi network from the Content type dropdown, enter your SSID, security type (WPA/WPA2/WPA3, WEP, or Open), and password, then download the PNG or SVG.'
      },
      {
        question: 'What error correction level should I use with a center logo?',
        answer: 'Quartile (Q) or High (H) gives extra redundancy so phones scan the code reliably even with a logo in the center.'
      }
    ],
    scripts: ['tools/qr/qrcodegen.js', 'tools/qr-generator/index.js'],
    styles: [],
    related: ['qr-code-scanner', 'base64-encoder-decoder', 'password-generator']
  },
  {
    id: 'qr',
    slug: 'qr-code-scanner',
    name: 'QR Scanner',
    category: 'Codes',
    availability: 'Camera',
    seoTitle: 'Online QR Code Scanner — Webcam & Image QR Reader | Gabi\'s Tools',
    metaDescription: 'Scan and decode QR codes directly in your browser using your webcam or local image files (PNG, JPEG, WebP). Automatically inspects Wi-Fi payloads and URL domains.',
    keywords: 'QR code scanner, scan QR code online, QR code reader from image, webcam QR scanner, decode QR code, WiFi QR reader',
    lead: 'Decode QR codes directly in your browser using a live webcam or local image files—with safe URL domain inspection and Wi-Fi credential parsing.',
    overview: [
      'Scan printed QR codes with your device camera or upload screenshots and photos (PNG, JPEG, WebP up to 10 MB) to decode them locally using jsQR.',
      'Inspect decoded text before opening links: web URLs highlight their hostname clearly, and Wi-Fi QR codes separate SSID, encryption type, and revealable password.'
    ],
    features: [
      'Live Camera scanning with front/rear camera switching and device selection',
      'Local Image scanning (PNG, JPEG, WebP up to 10 MB) without uploading photos',
      'Smart parsing for Wi-Fi QR codes (SSID, security, masked password) and clear domain preview for links',
      'One-click Copy result plus manual copy fallback'
    ],
    howTo: [
      'Keep Camera mode selected and click Start camera (or switch to Image mode to choose a local photo).',
      'Point a QR code at the frame or select an image file.',
      'Inspect the decoded text, domain, or Wi-Fi details, then copy the content or open verified links.'
    ],
    privacy: 'Camera frames and uploaded images stay strictly in memory inside your browser—nothing is sent to any server. Camera access requires HTTPS.',
    faqs: [
      {
        question: 'Can I scan a QR code from a screenshot or image file without a camera?',
        answer: 'Yes. Switch from Camera to Image mode and select any PNG, JPEG, or WebP file up to 10 MB to decode it locally.'
      },
      {
        question: 'Why does live camera scanning require HTTPS?',
        answer: 'Modern browsers restrict navigator.mediaDevices.getUserMedia camera access to secure HTTPS contexts for user privacy.'
      },
      {
        question: 'Does the scanner automatically open links?',
        answer: 'No. It displays the full decoded text and highlights the target domain first so you can review a link before deciding to open it.'
      }
    ],
    scripts: ['tools/qr/jsQR.js', 'tools/qr/index.js'],
    styles: [],
    related: ['qr-code-generator', 'totp-code-generator', 'base64-encoder-decoder']
  },
  {
    id: 'world-clock',
    slug: 'world-clock',
    name: 'World Clock',
    category: 'Time',
    availability: 'Online',
    seoTitle: 'Online World Clock — Live Cities, IANA Time Zones & UTC Sync | Gabi\'s Tools',
    metaDescription: 'Check live local time across major cities and all IANA time zones with fullscreen clock mode and optional UTCtime synchronization.',
    keywords: 'world clock, current time in cities, time zone clock, UTC time clock, international clock, IANA time zones, fullscreen digital clock',
    lead: 'Check accurate live time across global cities and any IANA time zone, complete with fullscreen mode and UTCtime synchronization.',
    overview: [
      'Track current local times side-by-side across Lisbon, New York, London, Tokyo, Sydney, Dubai, Singapore, Los Angeles, or add up to 16 cities from your browser\'s full IANA time zone catalog.',
      'Automatically syncs time offset against UTCtime when reachable and seamlessly falls back to your device clock offline.'
    ],
    features: [
      'Live second-by-second digital clock with local date and IANA zone display',
      'Starts with 8 global cities and lets you add or switch across all browser-supported IANA time zones (up to 16 saved)',
      'Fullscreen digital clock mode for desk displays and second monitors',
      'Syncs against UTCtime API with automatic device-clock fallback and shareable city lists'
    ],
    howTo: [
      'Select any city card on the right to inspect its live clock, date, and IANA zone.',
      'Use the dropdown in the toolbar to add new cities or remove ones you do not need.',
      'Click Fullscreen for a clean full-screen clock view, or Share tool to preserve your city list in a URL.'
    ],
    privacy: 'City lists stay local in your browser and shareable URL fragments. Only an optional clock-sync timestamp request is made to UTCtime.',
    faqs: [
      {
        question: 'Does the World Clock work offline?',
        answer: 'Yes. If UTCtime cannot be reached, the clock automatically falls back to your device\'s local system clock.'
      },
      {
        question: 'Can I share a custom list of cities with teammates?',
        answer: 'Yes. Clicking Share tool encodes your active city and list of up to 16 IANA zones into the link fragment.'
      },
      {
        question: 'Can I use it as a desk clock?',
        answer: 'Yes. Click the Fullscreen button inside the selected city panel to open a high-contrast fullscreen display.'
      }
    ],
    scripts: ['tools/world-clock/index.js'],
    styles: [],
    related: ['totp-code-generator', 'subnet-calculator', 'audio-frequency-sweep']
  },
  {
    id: 'model-viewer',
    slug: '3d-model-viewer',
    name: '3D Model Viewer',
    category: 'Design',
    availability: 'Local',
    seoTitle: "Online 3D Model Viewer for STL, OBJ, PLY, GLB & glTF | Gabi's Tools",
    metaDescription: 'Open STL, OBJ, PLY, GLB, and glTF files in a browser-based 3D viewer. Inspect models with wireframe, standard camera angles, and dimensions.',
    keywords: 'STL viewer, OBJ viewer, PLY viewer, GLB viewer, glTF viewer, 3D model viewer, 3D print model',
    lead: 'Open a local STL, OBJ, PLY, GLB, or glTF model and inspect it interactively in your browser.',
    overview: [
      'The 3D Model Viewer opens ASCII and binary STL, OBJ geometry, PLY meshes and point clouds, and self-contained glTF 2.0 models.',
      'Check the vertex and triangle counts and the size along each axis. A built-in bearing housing lets you try the controls before opening your own file.'
    ],
    features: [
      'Open or drop a local model file',
      'Orbit, pan, and zoom with mouse or touch',
      'Isometric, front, top, and right views, plus wireframe and a reference grid',
      'Local rendering and a model inspector with dimensions'
    ],
    howTo: [
      'Choose Open model or drop a file over the viewer.',
      'Drag to orbit, right-drag to pan, and scroll or pinch to zoom.',
      'Choose a standard angle, toggle Wireframe, or click Fit model to recenter the view.'
    ],
    privacy: 'The viewer reads files in your browser. Model data stays on your device.',
    faqs: [
      {
        question: 'Which files can I open?',
        answer: 'Open ASCII or binary STL, OBJ geometry, ASCII or binary PLY, and self-contained GLB or glTF 2.0 with embedded buffers and supported textures. ZIP archives, OBJ material sidecars, and optional glTF compression decoders are outside the supported formats.'
      },
      {
        question: 'How do I open a glTF model with a separate BIN file or textures?',
        answer: 'Export it again as a single GLB, or choose embedded buffers and textures when exporting glTF.'
      },
      {
        question: 'What units does the Model inspector use?',
        answer: 'Dimensions follow the source axes. glTF uses meters. STL, OBJ, and PLY sizes are shown in source units.'
      }
    ],
    scripts: ['tools/model-viewer/index.js'],
    styles: ['tools/model-viewer/viewer.css'],
    related: ['color-palette-generator', 'unicode-text-styles', 'resistor-color-code-calculator']
  }
];

export const TOOL_SEO_BY_ID = Object.fromEntries(TOOL_SEO_CATALOG.map(entry => [entry.id, entry]));
export const TOOL_SEO_BY_SLUG = Object.fromEntries(TOOL_SEO_CATALOG.map(entry => [entry.slug, entry]));

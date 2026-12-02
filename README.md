# My Portfolio ✦ さくひんしゅう

![website preview](/assets/images/embed.png)
A modern, interactive and opinionated portfolio by me, for me, showcasing my projects which I'm most proud of.

## Features

- **Responsive Design**: Optimized for desktop and mobile devices
- **Interactive Elements**: Hover effects, particle animations, and easter eggs
- **Command Palette**: Terminal-style interface with fun commands (Ctrl+K to open)
- **Performance**: Optimized loading with preconnects, preloads, and deferred scripts

## Technologies Used

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Fonts**: Google Fonts (Special Gothic Condensed/Expanded One)
- **Icons**: Custom SVG cursor hands

## Run locally

Run `python serve.py` from the portfolio directory, then open http://127.0.0.1:8000/.
Use `python serve.py --port 8080` to choose another port. Press Ctrl+C to stop the server.

## Deployment

Set **Settings > Pages > Build and deployment > Source** to **GitHub Actions**.
Pushes to `main` build and deploy the static site. The workflow sets `IS_DEVELOPMENT` to `false` in the Pages artifact and generates `hashes.txt` from the files in that artifact.

## License

See [LICENSE](LICENSE) file.

## Contact

- **Email**: contact@gabibrawl.dev
- **X (Twitter)**: [@GabiBrawl](https://x.com/GabiBrawl)

import UIKit
import SafariServices

class ViewController: UIViewController {

    private let scrollView = UIScrollView()
    private let contentStack = UIStackView()

    override func viewDidLoad() {
        super.viewDidLoad()
        setupUI()
    }

    private func setupUI() {
        view.backgroundColor = UIColor.systemBackground

        // Setup scroll view
        scrollView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scrollView)

        contentStack.axis = .vertical
        contentStack.spacing = 24
        contentStack.alignment = .center
        contentStack.translatesAutoresizingMaskIntoConstraints = false
        scrollView.addSubview(contentStack)

        NSLayoutConstraint.activate([
            scrollView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scrollView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scrollView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            scrollView.bottomAnchor.constraint(equalTo: view.bottomAnchor),

            contentStack.topAnchor.constraint(equalTo: scrollView.topAnchor, constant: 40),
            contentStack.leadingAnchor.constraint(equalTo: scrollView.leadingAnchor, constant: 24),
            contentStack.trailingAnchor.constraint(equalTo: scrollView.trailingAnchor, constant: -24),
            contentStack.bottomAnchor.constraint(equalTo: scrollView.bottomAnchor, constant: -40),
            contentStack.widthAnchor.constraint(equalTo: scrollView.widthAnchor, constant: -48)
        ])

        // App Icon
        let iconContainer = UIView()
        iconContainer.backgroundColor = UIColor.systemBlue
        iconContainer.layer.cornerRadius = 24
        iconContainer.translatesAutoresizingMaskIntoConstraints = false

        let iconLabel = UILabel()
        iconLabel.text = "{ }"
        iconLabel.font = UIFont.systemFont(ofSize: 36, weight: .bold)
        iconLabel.textColor = .white
        iconLabel.translatesAutoresizingMaskIntoConstraints = false
        iconContainer.addSubview(iconLabel)

        NSLayoutConstraint.activate([
            iconContainer.widthAnchor.constraint(equalToConstant: 100),
            iconContainer.heightAnchor.constraint(equalToConstant: 100),
            iconLabel.centerXAnchor.constraint(equalTo: iconContainer.centerXAnchor),
            iconLabel.centerYAnchor.constraint(equalTo: iconContainer.centerYAnchor)
        ])

        contentStack.addArrangedSubview(iconContainer)

        // Title
        let titleLabel = UILabel()
        titleLabel.text = "Web Console"
        titleLabel.font = UIFont.systemFont(ofSize: 32, weight: .bold)
        titleLabel.textColor = UIColor.label
        contentStack.addArrangedSubview(titleLabel)

        // Subtitle
        let subtitleLabel = UILabel()
        subtitleLabel.text = "Safari Web Inspector Extension"
        subtitleLabel.font = UIFont.systemFont(ofSize: 17, weight: .regular)
        subtitleLabel.textColor = UIColor.secondaryLabel
        contentStack.addArrangedSubview(subtitleLabel)

        contentStack.setCustomSpacing(8, after: titleLabel)
        contentStack.setCustomSpacing(32, after: subtitleLabel)

        // Instructions Card
        let instructionsCard = createInstructionsCard()
        contentStack.addArrangedSubview(instructionsCard)
        instructionsCard.widthAnchor.constraint(equalTo: contentStack.widthAnchor).isActive = true

        // Open Settings Button
        let settingsButton = UIButton(type: .system)
        settingsButton.setTitle("Open Safari Extension Settings", for: .normal)
        settingsButton.titleLabel?.font = UIFont.systemFont(ofSize: 17, weight: .semibold)
        settingsButton.backgroundColor = UIColor.systemBlue
        settingsButton.setTitleColor(.white, for: .normal)
        settingsButton.layer.cornerRadius = 12
        settingsButton.translatesAutoresizingMaskIntoConstraints = false
        settingsButton.addTarget(self, action: #selector(openSafariExtensionSettings), for: .touchUpInside)

        contentStack.addArrangedSubview(settingsButton)
        NSLayoutConstraint.activate([
            settingsButton.widthAnchor.constraint(equalTo: contentStack.widthAnchor),
            settingsButton.heightAnchor.constraint(equalToConstant: 50)
        ])

        // Features section
        contentStack.setCustomSpacing(40, after: settingsButton)

        let featuresTitle = UILabel()
        featuresTitle.text = "Features"
        featuresTitle.font = UIFont.systemFont(ofSize: 22, weight: .bold)
        featuresTitle.textColor = UIColor.label
        contentStack.addArrangedSubview(featuresTitle)

        let features = [
            ("Console Logs", "Capture console.log, warn, error, info, and debug calls"),
            ("Error Tracking", "Catch uncaught exceptions and promise rejections"),
            ("Network Monitor", "Inspect fetch and XMLHttpRequest calls"),
            ("Real-time Updates", "See logs as they happen in the popup")
        ]

        for (title, description) in features {
            let featureView = createFeatureRow(title: title, description: description)
            contentStack.addArrangedSubview(featureView)
            featureView.widthAnchor.constraint(equalTo: contentStack.widthAnchor).isActive = true
        }
    }

    private func createInstructionsCard() -> UIView {
        let card = UIView()
        card.backgroundColor = UIColor.secondarySystemBackground
        card.layer.cornerRadius = 16
        card.translatesAutoresizingMaskIntoConstraints = false

        let stack = UIStackView()
        stack.axis = .vertical
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        card.addSubview(stack)

        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: card.topAnchor, constant: 20),
            stack.leadingAnchor.constraint(equalTo: card.leadingAnchor, constant: 20),
            stack.trailingAnchor.constraint(equalTo: card.trailingAnchor, constant: -20),
            stack.bottomAnchor.constraint(equalTo: card.bottomAnchor, constant: -20)
        ])

        let headerLabel = UILabel()
        headerLabel.text = "Setup Instructions"
        headerLabel.font = UIFont.systemFont(ofSize: 20, weight: .semibold)
        headerLabel.textColor = UIColor.label
        stack.addArrangedSubview(headerLabel)

        let steps = [
            "1. Open Settings app on your device",
            "2. Navigate to Safari > Extensions",
            "3. Find \"Web Console\" and enable it",
            "4. Grant \"All Websites\" permission",
            "5. Open Safari and tap the extensions icon",
            "6. Select Web Console to view logs"
        ]

        for step in steps {
            let stepLabel = UILabel()
            stepLabel.text = step
            stepLabel.font = UIFont.systemFont(ofSize: 15, weight: .regular)
            stepLabel.textColor = UIColor.secondaryLabel
            stepLabel.numberOfLines = 0
            stack.addArrangedSubview(stepLabel)
        }

        return card
    }

    private func createFeatureRow(title: String, description: String) -> UIView {
        let container = UIView()
        container.translatesAutoresizingMaskIntoConstraints = false

        let titleLabel = UILabel()
        titleLabel.text = title
        titleLabel.font = UIFont.systemFont(ofSize: 17, weight: .semibold)
        titleLabel.textColor = UIColor.label
        titleLabel.translatesAutoresizingMaskIntoConstraints = false

        let descLabel = UILabel()
        descLabel.text = description
        descLabel.font = UIFont.systemFont(ofSize: 15, weight: .regular)
        descLabel.textColor = UIColor.secondaryLabel
        descLabel.numberOfLines = 0
        descLabel.translatesAutoresizingMaskIntoConstraints = false

        container.addSubview(titleLabel)
        container.addSubview(descLabel)

        NSLayoutConstraint.activate([
            titleLabel.topAnchor.constraint(equalTo: container.topAnchor, constant: 8),
            titleLabel.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            titleLabel.trailingAnchor.constraint(equalTo: container.trailingAnchor),

            descLabel.topAnchor.constraint(equalTo: titleLabel.bottomAnchor, constant: 4),
            descLabel.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            descLabel.trailingAnchor.constraint(equalTo: container.trailingAnchor),
            descLabel.bottomAnchor.constraint(equalTo: container.bottomAnchor, constant: -8)
        ])

        return container
    }

    @objc private func openSafariExtensionSettings() {
        SFSafariApplication.showPreferencesForExtension(withIdentifier: "com.webconsole.WebConsoleExtension") { error in
            if let error = error {
                print("Error opening Safari extension preferences: \(error)")
                // Fallback to general settings
                DispatchQueue.main.async {
                    if let settingsUrl = URL(string: UIApplication.openSettingsURLString) {
                        UIApplication.shared.open(settingsUrl)
                    }
                }
            }
        }
    }
}

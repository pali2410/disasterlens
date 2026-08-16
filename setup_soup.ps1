# Create a virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install soup-cli with training dependencies from the cloned repo
echo "Installing Soup CLI from local clone..."
pip install -e .\Soup[train]

echo "Soup is installed! You can now run:"
echo "soup doctor"
echo "soup train --config soup.yaml"

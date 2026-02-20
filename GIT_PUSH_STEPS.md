# Push This Project to Git

## 1. Create a new repo on GitHub/GitLab

- **GitHub:** https://github.com/new  
- Create a repo (e.g. `Integrity-Command-Center`).  
- **Do not** add a README, .gitignore, or license (project already has them).  
- Copy the repo URL (e.g. `https://github.com/YOUR_USERNAME/Integrity-Command-Center.git`).

---

## 2. Initialize Git and push (run in project root)

```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center

# Initialize repo
git init

# Add all files (respects .gitignore)
git add .

# First commit
git commit -m "Initial commit: Integrity Command Center - fraud detection platform"

# Rename branch to main (if needed)
git branch -M main

# Add your remote (replace with YOUR repo URL)
git remote add origin https://github.com/YOUR_USERNAME/Integrity-Command-Center.git

# Push
git push -u origin main
```

---

## 3. If you use SSH instead of HTTPS

```bash
git remote add origin git@github.com:YOUR_USERNAME/Integrity-Command-Center.git
git push -u origin main
```

---

## 4. Later: push updates

```bash
cd /Users/saketgande/Desktop/Integrity_Command_Center
git add .
git commit -m "Your commit message"
git push
```

---

**Note:** `.gitignore` is set so `node_modules/`, `venv/`, `data-generation/generated_invoices/`, and `.env.local` are not pushed.

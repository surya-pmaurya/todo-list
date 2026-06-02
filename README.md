# Todo List Application

Welcome to the **Todo List** project! This is a responsive, feature-rich React application that helps users manage their daily tasks efficiently.

## 🎯 Purpose of the Project

The purpose of this project is to build a robust task management interface. It serves as an excellent demonstration of intermediate React concepts, specifically:
- **State Management:** Using the React Context API (`TodoContext`) to avoid prop-drilling and manage global state cleanly.
- **Data Persistence:** Leveraging the browser's `localStorage` to save and retrieve todos, ensuring user data isn't lost on page refresh.
- **CRUD Operations:** Implementing full Create, Read, Update, and Delete functionality for tasks.

## 🚀 Tech Stack

### Frontend
- **Framework:** React.js powered by Vite for a fast and optimized development experience.
- **Styling:** Tailwind CSS for a highly responsive, modern, and clean user interface.
- **State Management:** React Hooks (`useState`, `useEffect`, `useContext`) combined with a custom Context Provider.
- **Storage:** Browser Local Storage.

---

## ⚙️ Installation & Setup Process

Follow these step-by-step instructions to get the project running on your local machine.

### Prerequisites
- Node.js (v16 or higher recommended)
- npm (Node Package Manager)

### 1. Clone the repository
```bash
git clone <your-repository-url>
cd todo-list
```

### 2. Install Dependencies
Open your terminal inside the project directory and run:
```bash
npm install
```

### 3. Start the Development Server
Run the following command to start Vite's local development server:
```bash
npm run dev
```

### 4. Open the Application
Once the server is running, open your browser and navigate to `http://localhost:5173` (or the specific port provided in your terminal) to start managing your tasks!

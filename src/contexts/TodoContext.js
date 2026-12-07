import { useContext, createContext } from "react";

export const TodoContext = createContext({
    todos: [
        {
            id: 1,
            todo: "React Done",
            completed: false
        },
    ],
    addTodo: async () => {},
    updateTodo: async () => {},
    deleteTodo: async () => {},
    markAsDone: async () => {},
})

export const useTodo = () => {
    return useContext(TodoContext);
}

export const TodoProvider = TodoContext.Provider

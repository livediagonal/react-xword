import React, { useEffect } from "react";
import "../styles/Modal.css";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAction?: () => void;
  title: string | React.ReactNode;
  message: string | React.ReactNode;
  type: "success" | "error" | "start" | "info";
  buttonText?: string;
  /** Optional React node to replace the default action button */
  actions?: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onAction,
  title,
  message,
  type,
  buttonText,
  actions,
}) => {
  /*
   * The early return for a closed modal used to sit above this hook, so opening
   * or closing changed the hook count and React threw. Guard inside the effect
   * instead — a closed modal simply doesn't bind the listener.
   */
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        onClose();
        onAction?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, onAction]);

  if (!isOpen) return null;

  const getButtonText = () => {
    if (buttonText) return buttonText;
    switch (type) {
      case "success":
        return "Celebrate!";
      case "error":
        return "Continue Solving";
      case "start":
        return "Start";
      case "info":
        return "Close";
      default:
        return "Close";
    }
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    // Only close if the click was directly on the overlay
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        className={`modal-content ${type}`}
        onClick={(e) => e.stopPropagation()}
      >
        {typeof title === "string" ? (
          <h2 className="modal-title">{title}</h2>
        ) : (
          title
        )}
        <div className="modal-message">{message}</div>
        {actions ? (
          actions
        ) : (
          <button
            className="modal-button"
            onClick={() => {
              onClose();
              onAction?.();
            }}
          >
            {getButtonText()}
          </button>
        )}
      </div>
    </div>
  );
};

export default Modal;
